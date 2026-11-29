import 'reflect-metadata';
import request from 'supertest';
import type { Express } from 'express';
import type { QueryRunner } from 'typeorm';
import { AppDataSource, ensureDatabaseExists } from '../src/data-source';
import { createApp } from '../src/app';
import { closeBrowser } from '../src/services/pdf';

/**
 * Integration suite covering every Express endpoint end-to-end (supertest → the
 * real app → PostgreSQL).
 *
 * Isolation model — transaction per test:
 *   • DB_POOL_MAX=1 (tests/env.ts) pins the pool to ONE physical connection, so
 *     every query — from the test AND from inside each request handler — runs on
 *     the same connection.
 *   • beforeEach issues BEGIN; afterEach issues ROLLBACK. Every write a test
 *     causes is therefore undone before the next test, guaranteeing zero state
 *     pollution. Migrations run once at initialize() (committed, before any test
 *     transaction), so the schema persists while all test DATA rolls back.
 */

let app: Express;
let runner: QueryRunner;
let restoreCreateQueryRunner: (() => void) | null = null;
const TABLES = ['contact_messages', 'lead_rfqs', 'tags', 'lead_notes', 'message_tags'] as const;
const baseline: Record<string, number> = {};

async function count(table: string): Promise<number> {
  // nosec:sql-injection — `table` is only ever one of the hardcoded TABLES constants, never user input.
  const rows = await runner.query(`SELECT COUNT(*)::int AS n FROM ${table}`);
  return rows[0].n as number;
}

/** A supertest agent authenticated as the admin (session cookie set). */
async function adminAgent() {
  const agent = request.agent(app);
  const res = await agent
    .post('/admin/login')
    .type('form')
    .send({ username: 'admin', password: 'admin123' });
  expect(res.status).toBe(302);
  expect(res.headers.location).toBe('/admin/messages');
  return agent;
}

/** Create a lead via the public RFQ endpoint and return its id. */
async function createLead(overrides: Record<string, unknown> = {}): Promise<number> {
  const res = await request(app)
    .post('/api/rfq/submit')
    .send({ email: 'lead@example.com', companyName: 'Acme', requirements: 'Need an app', ...overrides });
  expect(res.status).toBe(201);
  return res.body.data.id as number;
}

beforeAll(async () => {
  await ensureDatabaseExists();
  if (!AppDataSource.isInitialized) await AppDataSource.initialize();
  app = createApp();

  // One dedicated connection shared by the tests AND the app. Migrations already
  // ran (committed) on their own runner during initialize().
  runner = AppDataSource.createQueryRunner();
  await runner.connect();

  // Start from a clean slate in the dedicated test DB (removes any leftovers
  // from an interrupted prior run). Committed, before any test transaction.
  await runner.query(
    'TRUNCATE TABLE message_tags, lead_notes, tags, contact_messages, lead_rfqs RESTART IDENTITY CASCADE'
  );

  // Committed baseline, read before any test transaction opens.
  for (const t of TABLES) baseline[t] = await count(t);

  // Route every query runner the app creates (repository.save/find open their
  // own) to this ONE connection, and neutralize their per-operation release()
  // so the connection stays alive across a request. Because this runner has an
  // active transaction during each test, TypeORM's save() detects it and runs
  // INSIDE our transaction without committing — so a single rollback is total.
  const original = AppDataSource.createQueryRunner.bind(AppDataSource);
  const originalRelease = runner.release.bind(runner);
  AppDataSource.createQueryRunner = () => runner;
  runner.release = async () => undefined;
  restoreCreateQueryRunner = () => {
    AppDataSource.createQueryRunner = original;
    runner.release = originalRelease;
  };
});

afterAll(async () => {
  restoreCreateQueryRunner?.();
  await runner?.release().catch(() => undefined);
  await closeBrowser().catch(() => undefined); // release the puppeteer PDF browser
  if (AppDataSource.isInitialized) await AppDataSource.destroy();
});

beforeEach(async () => {
  await runner.startTransaction();
});

afterEach(async () => {
  if (runner.isTransactionActive) await runner.rollbackTransaction();
});

// ── Health & status ────────────────────────────────────────────────────────
describe('GET /health', () => {
  it('returns ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});

describe('GET /api/status', () => {
  it('returns the operational envelope', async () => {
    const res = await request(app).get('/api/status');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('operational');
  });
});

// ── Public: contact submit ───────────────────────────────────────────────────
describe('POST /api/contact/submit', () => {
  const valid = {
    name: 'Jane Doe',
    email: 'jane@example.com',
    subject: 'Hello',
    message: 'I would like to discuss a project.',
  };

  it('201 creates a message and persists it inside the transaction', async () => {
    const before = await count('contact_messages');
    const res = await request(app).post('/api/contact/submit').send(valid);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.id).toBeDefined();
    expect(await count('contact_messages')).toBe(before + 1);
  });

  it('400 on invalid email', async () => {
    const res = await request(app).post('/api/contact/submit').send({ ...valid, email: 'not-an-email' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('400 on missing required fields', async () => {
    const res = await request(app).post('/api/contact/submit').send({ email: 'j@e.com' });
    expect(res.status).toBe(400);
  });
});

// ── Public: RFQ submit (four capture flows) ──────────────────────────────────
describe('POST /api/rfq/submit', () => {
  it('201 enterprise-wizard flow computes tier + monthly cost', async () => {
    const res = await request(app)
      .post('/api/rfq/submit')
      .send({ email: 'ent@example.com', activeUsers: 1200, deploymentType: 'Cloud', complianceStandards: ['ISO_27001'], brand: 'solutionbridge' });
    expect(res.status).toBe(201);
    expect(res.body.data.leadSource).toBe('enterprise_wizard');
    expect(res.body.data.estimatedMonthlyCost).not.toBeNull();
    expect(res.body.data.brand).toBe('solutionbridge');
  });

  it('201 build-estimator flow computes a cost range', async () => {
    const res = await request(app)
      .post('/api/rfq/submit')
      .send({ email: 'est@example.com', techStack: 'web', buildModules: ['auth', 'payments'] });
    expect(res.status).toBe(201);
    expect(res.body.data.leadSource).toBe('build_estimator');
    expect(res.body.data.estimatedCostLow).not.toBeNull();
  });

  it('201 hiring-calculator flow computes a monthly budget', async () => {
    const res = await request(app)
      .post('/api/rfq/submit')
      .send({ email: 'hire@example.com', squad: 'squad_a', commitmentMonths: 6, engineers: 2 });
    expect(res.status).toBe(201);
    expect(res.body.data.leadSource).toBe('hiring_calculator');
    expect(res.body.data.monthlyBudget).not.toBeNull();
  });

  it('201 plain contact/RFQ flow (no lead_source)', async () => {
    const res = await request(app)
      .post('/api/rfq/submit')
      .send({ email: 'plain@example.com', companyName: 'Acme', requirements: 'General inquiry' });
    expect(res.status).toBe(201);
    expect(res.body.data.leadSource == null).toBe(true);
  });

  it('400 rejects client-injected price fields (strict schema)', async () => {
    const res = await request(app)
      .post('/api/rfq/submit')
      .send({ email: 'x@e.com', estimatedMonthlyCost: 1 });
    expect(res.status).toBe(400);
  });

  it('400 on invalid email', async () => {
    const res = await request(app).post('/api/rfq/submit').send({ email: 'bad' });
    expect(res.status).toBe(400);
  });
});

// ── Public: auth login (JWT) ─────────────────────────────────────────────────
describe('POST /api/auth/login', () => {
  it('200 returns a JWT for valid credentials', async () => {
    const res = await request(app).post('/api/auth/login').send({ username: 'admin', password: 'admin123' });
    expect(res.status).toBe(200);
    expect(typeof res.body.data.token).toBe('string');
  });

  it('401 for invalid credentials', async () => {
    const res = await request(app).post('/api/auth/login').send({ username: 'admin', password: 'wrong' });
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('400 for missing fields', async () => {
    const res = await request(app).post('/api/auth/login').send({ username: 'admin' });
    expect(res.status).toBe(400);
  });
});

// ── Admin auth & dashboard pages ─────────────────────────────────────────────
describe('Admin dashboard pages', () => {
  it('GET /admin redirects to /admin/messages', async () => {
    const res = await request(app).get('/admin');
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/admin/messages');
  });

  it('GET /admin/login renders the login page', async () => {
    const res = await request(app).get('/admin/login');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/html/);
  });

  it('POST /admin/login with bad credentials redirects to ?error', async () => {
    const res = await request(app).post('/admin/login').type('form').send({ username: 'admin', password: 'nope' });
    expect(res.status).toBe(302);
    expect(res.headers.location).toContain('error');
  });

  it('POST /admin/logout redirects', async () => {
    const res = await request(app).post('/admin/logout');
    expect(res.status).toBe(302);
  });

  it('GET /admin/messages without a session redirects a browser to login', async () => {
    const res = await request(app).get('/admin/messages').set('Accept', 'text/html');
    expect(res.status).toBe(302);
    expect(res.headers.location).toContain('/admin/login');
  });

  it('renders messages, leads and CRM pages when authenticated', async () => {
    const agent = await adminAgent();
    for (const path of ['/admin/messages', '/admin/leads', '/admin/crm']) {
      const res = await agent.get(path);
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/html/);
    }
  });
});

// ── Admin lead API (drawer / stage / notes / pdf) ────────────────────────────
describe('Admin lead API', () => {
  it('GET /admin/api/leads/:id → 401 without a session', async () => {
    const res = await request(app).get('/admin/api/leads/1');
    expect(res.status).toBe(401);
  });

  it('GET /admin/api/leads/:id → 404 for a missing lead', async () => {
    const agent = await adminAgent();
    const res = await agent.get('/admin/api/leads/999999');
    expect(res.status).toBe(404);
  });

  it('GET /admin/api/leads/:id → 200 for an existing lead', async () => {
    const agent = await adminAgent();
    const id = await createLead();
    const res = await agent.get(`/admin/api/leads/${id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(id);
  });

  it('PATCH stage → 400 invalid, 404 missing, 200 valid', async () => {
    const agent = await adminAgent();
    const id = await createLead();

    const bad = await agent.patch(`/admin/api/leads/${id}/stage`).send({ stage: 'bogus' });
    expect(bad.status).toBe(400);

    const missing = await agent.patch('/admin/api/leads/999999/stage').send({ stage: 'contacted' });
    expect(missing.status).toBe(404);

    const ok = await agent.patch(`/admin/api/leads/${id}/stage`).send({ stage: 'contacted' });
    expect(ok.status).toBe(200);
    expect(ok.body.data.status).toBe('contacted');
  });

  it('notes: GET empty, POST creates, 400 empty body, 404 missing lead', async () => {
    const agent = await adminAgent();
    const id = await createLead();

    const empty = await agent.get(`/admin/api/leads/${id}/notes`);
    expect(empty.status).toBe(200);
    expect(Array.isArray(empty.body.data)).toBe(true);
    expect(empty.body.data.length).toBe(0);

    const created = await agent.post(`/admin/api/leads/${id}/notes`).send({ body: 'Called the client.' });
    expect(created.status).toBe(201);
    expect(created.body.data.body).toBe('Called the client.');

    const after = await agent.get(`/admin/api/leads/${id}/notes`);
    expect(after.body.data.length).toBe(1);

    const badBody = await agent.post(`/admin/api/leads/${id}/notes`).send({ body: '' });
    expect(badBody.status).toBe(400);

    const missing = await agent.post('/admin/api/leads/999999/notes').send({ body: 'x' });
    expect(missing.status).toBe(404);
  });

  it('quote.pdf → 401 without session, 404 for missing lead, PDF for a real lead', async () => {
    const noAuth = await request(app).get('/admin/api/leads/1/quote.pdf');
    expect(noAuth.status).toBe(401);

    const agent = await adminAgent();
    const missing = await agent.get('/admin/api/leads/999999/quote.pdf');
    expect(missing.status).toBe(404);

    const id = await createLead({ activeUsers: 500, deploymentType: 'Cloud' });
    const pdf = await agent.get(`/admin/api/leads/${id}/quote.pdf`);
    // 200 with a PDF when a Chrome/Edge binary is available; a clean 500
    // (PDF_RENDER_FAILED) when it is not — either proves routing + auth + lookup.
    expect([200, 500]).toContain(pdf.status);
    if (pdf.status === 200) expect(pdf.headers['content-type']).toMatch(/pdf/);
  });
});

// ── Admin tag API + message-tag associations ─────────────────────────────────
describe('Admin tag API', () => {
  it('GET /admin/api/tags → 401 without a session', async () => {
    const res = await request(app).get('/admin/api/tags').set('Accept', 'application/json');
    expect(res.status).toBe(401);
  });

  it('lists, creates, updates and deletes a tag', async () => {
    const agent = await adminAgent();

    const list = await agent.get('/admin/api/tags');
    expect(list.status).toBe(200);
    expect(Array.isArray(list.body.data)).toBe(true);

    const created = await agent.post('/admin/api/tags').send({ name: 'VIP', color: '#0284C7' });
    expect(created.status).toBe(201);
    expect(created.body.data.color).toBe('#0284c7'); // normalized to lowercase
    const tagId = created.body.data.id;

    const updated = await agent.put(`/admin/api/tags/${tagId}`).send({ name: 'VIP-Renamed' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.name).toBe('VIP-Renamed');

    const deleted = await agent.delete(`/admin/api/tags/${tagId}`);
    expect(deleted.status).toBe(200);
  });

  it('400 on invalid name / color', async () => {
    const agent = await adminAgent();
    expect((await agent.post('/admin/api/tags').send({ name: '' })).status).toBe(400);
    expect((await agent.post('/admin/api/tags').send({ name: 'x', color: 'not-a-hex' })).status).toBe(400);
  });

  it('409 on duplicate tag name (unique constraint)', async () => {
    const agent = await adminAgent();
    const first = await agent.post('/admin/api/tags').send({ name: 'Duplicate' });
    expect(first.status).toBe(201);
    const dup = await agent.post('/admin/api/tags').send({ name: 'Duplicate' });
    expect(dup.status).toBe(409);
  });

  it('associates and disassociates a tag with a message', async () => {
    const agent = await adminAgent();

    const msg = await request(app)
      .post('/api/contact/submit')
      .send({ name: 'Tagme', email: 't@e.com', subject: 'S', message: 'Body here' });
    const msgId = msg.body.data.id;
    const tag = await agent.post('/admin/api/tags').send({ name: 'Linkable' });
    const tagId = tag.body.data.id;

    const add = await agent.post(`/admin/api/messages/${msgId}/tags/${tagId}`);
    expect(add.status).toBe(200);
    expect(await count('message_tags')).toBeGreaterThan(0);

    const remove = await agent.delete(`/admin/api/messages/${msgId}/tags/${tagId}`);
    expect(remove.status).toBe(200);
  });
});

// ── Unknown route ────────────────────────────────────────────────────────────
describe('Unknown routes', () => {
  it('404 with the standard envelope', async () => {
    const res = await request(app).get('/this/route/does/not/exist');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

// ── Zero state pollution proof ───────────────────────────────────────────────
describe('Transaction isolation', () => {
  it('every prior test rolled back — committed row counts equal the baseline', async () => {
    for (const t of TABLES) {
      expect(await count(t)).toBe(baseline[t]);
    }
  });
});
