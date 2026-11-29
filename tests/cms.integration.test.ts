import 'reflect-metadata';
import request from 'supertest';
import type { Express } from 'express';
import type { QueryRunner } from 'typeorm';
import { AppDataSource, ensureDatabaseExists } from '../src/data-source';
import { createApp } from '../src/app';
import { seedCmsData } from '../src/seeds/cms.seed';
import { SiteSetting } from '../src/entities/SiteSetting';

let app: Express;
let runner: QueryRunner;
let restoreCreateQueryRunner: (() => void) | null = null;

const CMS_TABLES = [
  'site_settings',
  'page_sections',
  'service_items',
  'portfolio_projects',
  'team_members',
  'pricing_plans',
  'testimonials',
  'faq_items',
  'client_logos',
  'blog_posts',
  'newsletter_subscribers',
  'media_assets',
] as const;

const baseline: Record<string, number> = {};

async function count(table: string): Promise<number> {
  // nosec:sql-injection — `table` is only ever from CMS_TABLES constant.
  const rows = await runner.query(`SELECT COUNT(*)::int AS n FROM ${table}`);
  return rows[0].n as number;
}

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

beforeAll(async () => {
  await ensureDatabaseExists();
  if (!AppDataSource.isInitialized) await AppDataSource.initialize();
  app = createApp();

  runner = AppDataSource.createQueryRunner();
  await runner.connect();

  const original = AppDataSource.createQueryRunner.bind(AppDataSource);
  const originalRelease = runner.release.bind(runner);
  AppDataSource.createQueryRunner = () => runner;
  runner.release = async () => undefined;
  restoreCreateQueryRunner = () => {
    AppDataSource.createQueryRunner = original;
    runner.release = originalRelease;
  };

  await runner.query(
    `TRUNCATE TABLE ${CMS_TABLES.join(', ')} RESTART IDENTITY CASCADE`
  );
  await seedCmsData(AppDataSource);

  for (const t of CMS_TABLES) baseline[t] = await count(t);
});

afterAll(async () => {
  restoreCreateQueryRunner?.();
  await runner?.release().catch(() => undefined);
  if (AppDataSource.isInitialized) await AppDataSource.destroy();
});

beforeEach(async () => {
  await runner.startTransaction();
});

afterEach(async () => {
  if (runner.isTransactionActive) await runner.rollbackTransaction();
});

describe('CMS seed idempotency', () => {
  it('seeds missing records on empty tables without overwriting existing admin edits', async () => {
    // Edit an existing setting inside this test transaction
    const repo = AppDataSource.getRepository(SiteSetting);
    const setting = await repo.findOneByOrFail({ settingKey: 'default' });
    setting.tagline = 'Custom Admin Tagline';
    await repo.save(setting);

    // Re-running seedCmsData must preserve the admin edit and not duplicate rows
    await seedCmsData(AppDataSource);

    const after = await repo.findOneByOrFail({ settingKey: 'default' });
    expect(after.tagline).toBe('Custom Admin Tagline');
    expect(await count('site_settings')).toBe(1);
    expect(await count('page_sections')).toBe(45);
    expect(await count('service_items')).toBe(6);
    expect(await count('blog_posts')).toBe(12);
  });

  it('re-populates CMS tables cleanly from an empty state', async () => {
    await runner.query(`TRUNCATE TABLE ${CMS_TABLES.join(', ')} RESTART IDENTITY CASCADE`);
    expect(await count('service_items')).toBe(0);

    await seedCmsData(AppDataSource);
    expect(await count('site_settings')).toBe(1);
    expect(await count('page_sections')).toBe(45);
    expect(await count('service_items')).toBe(6);
    expect(await count('portfolio_projects')).toBe(6);
    expect(await count('team_members')).toBe(5);
    expect(await count('pricing_plans')).toBe(3);
    expect(await count('testimonials')).toBe(3);
    expect(await count('faq_items')).toBe(6);
    expect(await count('client_logos')).toBe(6);
    expect(await count('blog_posts')).toBe(12);
  });
});

describe('Public CMS content endpoints', () => {
  it('GET /api/content/bootstrap returns all hydrated collections', async () => {
    const res = await request(app).get('/api/content/bootstrap');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const d = res.body.data;
    expect(d.siteSettings.companyName).toBe('Solution Bridge');
    expect(Object.keys(d.pages)).toEqual(
      expect.arrayContaining(['home', 'about', 'service', 'contact', 'message', 'teams', 'project', 'news'])
    );
    expect(d.services).toHaveLength(6);
    expect(d.projects).toHaveLength(6);
    expect(d.team).toHaveLength(5);
    expect(d.pricingPlans).toHaveLength(3);
    expect(d.testimonials).toHaveLength(3);
    expect(d.faqs).toHaveLength(6);
    expect(d.clientLogos).toHaveLength(6);
    expect(d.blogPosts).toHaveLength(3);
  });

  it('GET /api/content/posts supports pagination and category filtering', async () => {
    const page1 = await request(app).get('/api/content/posts?category=all&page=1&limit=6');
    expect(page1.status).toBe(200);
    expect(page1.body.data.total).toBe(12);
    expect(page1.body.data.totalPages).toBe(2);
    expect(page1.body.data.items).toHaveLength(6);
    expect(page1.body.data.categories.find((c: { slug: string }) => c.slug === 'all')?.count).toBe(12);

    const devPosts = await request(app).get('/api/content/posts?category=architecture&page=1&limit=6');
    expect(devPosts.status).toBe(200);
    expect(devPosts.body.data.total).toBe(2);
    expect(devPosts.body.data.items.every((p: { categorySlug: string }) => p.categorySlug === 'architecture')).toBe(true);
  });

  it('GET /api/content/posts/:idOrSlug returns post + relatedPosts or 404', async () => {
    const byId = await request(app).get('/api/content/posts/1');
    expect(byId.status).toBe(200);
    expect(byId.body.data.post.slug).toBe('designing-resilient-microservices-enterprise-workloads');
    expect(byId.body.data.relatedPosts.length).toBeGreaterThan(0);

    const bySlug = await request(app).get('/api/content/posts/contract-testing-automated-e2e-pipelines-distributed-teams');
    expect(bySlug.status).toBe(200);
    expect(bySlug.body.data.post.id).toBe(12);

    const missing = await request(app).get('/api/content/posts/nonexistent-article');
    expect(missing.status).toBe(404);
    expect(missing.body.success).toBe(false);
  });
});

describe('Public newsletter subscription', () => {
  it('POST /api/newsletter/subscribe handles new, duplicate, and invalid emails', async () => {
    const first = await request(app)
      .post('/api/newsletter/subscribe')
      .send({ email: '  Reader@Example.COM ' });
    expect(first.status).toBe(201);
    expect(first.body.success).toBe(true);
    expect(first.body.data.email).toBe('reader@example.com');
    expect(first.body.data.alreadySubscribed).toBe(false);

    const dup = await request(app)
      .post('/api/newsletter/subscribe')
      .send({ email: 'reader@example.com' });
    expect(dup.status).toBe(200);
    expect(dup.body.success).toBe(true);
    expect(dup.body.data.alreadySubscribed).toBe(true);

    const invalid = await request(app)
      .post('/api/newsletter/subscribe')
      .send({ email: 'not-valid' });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('VALIDATION_FAILED');
  });
});

describe('Admin CMS & Media authentication guards', () => {
  it('rejects unauthenticated requests to all /admin/api/cms/* and /admin/api/media endpoints with 401', async () => {
    const checks = [
      request(app).get('/admin/api/cms/settings'),
      request(app).put('/admin/api/cms/settings').send({ tagline: 'Hack' }),
      request(app).get('/admin/api/cms/pages'),
      request(app).put('/admin/api/cms/pages/home/sections/hero').send({ title: 'Hack' }),
      request(app).get('/admin/api/cms/newsletter'),
      request(app).get('/admin/api/cms/newsletter.csv'),
      request(app).get('/admin/api/media'),
      request(app).post('/admin/api/media'),
      request(app).delete('/admin/api/media/1'),
    ];

    for (const r of ['services', 'projects', 'team', 'pricing', 'testimonials', 'faqs', 'clients', 'blog']) {
      checks.push(request(app).get(`/admin/api/cms/${r}`));
      checks.push(request(app).post(`/admin/api/cms/${r}`).send({}));
      checks.push(request(app).put(`/admin/api/cms/${r}/1`).send({}));
      checks.push(request(app).delete(`/admin/api/cms/${r}/1`));
      checks.push(request(app).patch(`/admin/api/cms/${r}/reorder`).send({ ids: [1] }));
    }

    const responses = await Promise.all(checks);
    for (const res of responses) {
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    }
  });

  it('redirects unauthenticated browser requests to /admin/cms/* pages to /admin/login', async () => {
    for (const p of [
      '/admin/cms/settings',
      '/admin/cms/pages',
      '/admin/cms/services',
      '/admin/cms/pricing-faqs',
      '/admin/cms/portfolio',
      '/admin/cms/people',
      '/admin/cms/blog',
      '/admin/cms/newsletter',
      '/admin/cms/media',
    ]) {
      const res = await request(app).get(p).set('Accept', 'text/html');
      expect(res.status).toBe(302);
      expect(res.headers.location).toContain('/admin/login');
    }
  });
});

describe('Authenticated CMS CRUD, reorder, visibility & media round-trip', () => {
  it('updates settings and section visibility and reflects changes in /api/content/bootstrap', async () => {
    const agent = await adminAgent();

    const upSettings = await agent
      .put('/admin/api/cms/settings')
      .send({ tagline: 'Live Updated Tagline' });
    expect(upSettings.status).toBe(200);

    const hideNews = await agent
      .put('/admin/api/cms/pages/home/sections/newsletter')
      .send({ isVisible: false });
    expect(hideNews.status).toBe(200);

    const boot = await request(app).get('/api/content/bootstrap');
    expect(boot.status).toBe(200);
    expect(boot.body.data.siteSettings.tagline).toBe('Live Updated Tagline');
    expect(boot.body.data.pages.home.newsletter).toBeUndefined();
  });

  it('creates, updates, reorders, and deletes FAQs and reflects them in bootstrap', async () => {
    const agent = await adminAgent();

    const created = await agent
      .post('/admin/api/cms/faqs')
      .send({ question: 'New Admin FAQ?', answer: 'Yes, managed from admin.', isActive: true });
    expect(created.status).toBe(201);
    const faqId = created.body.data.id as number;

    const updated = await agent
      .put(`/admin/api/cms/faqs/${faqId}`)
      .send({ question: 'Updated Admin FAQ?' });
    expect(updated.status).toBe(200);

    const listRes = await agent.get('/admin/api/cms/faqs');
    const allIds = (listRes.body.data as { id: number }[]).map((x) => x.id);
    const reorderedIds = [faqId, ...allIds.filter((id) => id !== faqId)];

    const reorderRes = await agent
      .patch('/admin/api/cms/faqs/reorder')
      .send({ ids: reorderedIds });
    expect(reorderRes.status).toBe(200);
    expect(reorderRes.body.data[0].id).toBe(faqId);

    const bootAfter = await request(app).get('/api/content/bootstrap');
    expect(bootAfter.body.data.faqs[0].question).toBe('Updated Admin FAQ?');

    const del = await agent.delete(`/admin/api/cms/faqs/${faqId}`);
    expect(del.status).toBe(200);
  });

  it('sanitizes blog HTML on write and exposes newsletter CSV to authenticated admins', async () => {
    const agent = await adminAgent();

    const created = await agent.post('/admin/api/cms/blog').send({
      slug: 'integration-sanitized-post',
      title: 'Sanitized Post',
      summary: 'Summary',
      contentHtml: '<p onclick="evil()">Body</p><script>evil()</script>',
      category: 'Software World',
      categorySlug: 'software',
      tagsJson: ['Security'],
      displayDate: 'Nov 25, 2026',
      dateTimeAttr: '2026-11-25',
      readTime: '2 min read',
      author: 'Tester',
      authorRole: 'QA',
      imageUrl: '/assets/images/news/news1.jpg',
      gradient: 'linear-gradient(#000,#111)',
      icon: '🛡️',
      isPublished: true,
    });
    expect(created.status).toBe(201);
    expect(created.body.data.contentHtml).toBe('<p>Body</p>');

    await request(app)
      .post('/api/newsletter/subscribe')
      .send({ email: 'csv-user@example.com' });

    const csv = await agent.get('/admin/api/cms/newsletter.csv');
    expect(csv.status).toBe(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.text).toContain('csv-user@example.com');
  });

  it('uploads, serves, and deletes media assets safely', async () => {
    const agent = await adminAgent();

    const bad = await agent
      .post('/admin/api/media')
      .attach('file', Buffer.from('not-an-image'), { filename: 'x.txt', contentType: 'text/plain' });
    expect(bad.status).toBe(400);

    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64'
    );
    const up = await agent
      .post('/admin/api/media')
      .field('folder', 'logos')
      .attach('file', png, { filename: 'test.png', contentType: 'image/png' });
    expect(up.status).toBe(201);
    expect(up.body.data.url).toMatch(/^\/uploads\/.+\.png$/);

    const served = await request(app).get(up.body.data.url);
    expect(served.status).toBe(200);
    expect(served.headers['cross-origin-resource-policy']).toBe('cross-origin');

    const del = await agent.delete(`/admin/api/media/${up.body.data.id}`);
    expect(del.status).toBe(200);
  });
});

describe('CMS transaction isolation', () => {
  it('rolled back every prior test — committed row counts equal the baseline', async () => {
    for (const t of CMS_TABLES) {
      expect(await count(t)).toBe(baseline[t]);
    }
  });
});
