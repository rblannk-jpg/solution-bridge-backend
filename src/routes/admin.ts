import { Router, Request, Response } from 'express';
import { AppDataSource } from '../data-source';
import { ContactMessage } from '../entities/ContactMessage';
import { Tag } from '../entities/Tag';
import { LeadRfq } from '../entities/LeadRfq';
import { requireSession } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { asyncHandler } from '../utils/asyncHandler';
import { changePasswordSchema } from '../dto/auth.dto';
import { getAccount, updateAccountPassword } from '../controllers/auth.controller';
import { authService } from '../services/auth.service';
import cmsViewsRoutes from './cms-views';
import { crmService, isStage, isBrand, STAGES, BRAND_META } from '../services/crm';
import { TAG_COLOR_PRESETS } from '../dto/tag.dto';
import { notesService } from '../services/notes';
import { createNoteSchema } from '../dto/note.dto';
import { buildQuotation } from '../services/quotation';
import { renderHtmlToPdf } from '../services/pdf';
import { analyticsService, isGranularity, type Granularity } from '../services/analytics.service';

/** Promisified EJS render for producing an HTML string (for PDF rendering). */
function renderView(
  app: Request['app'],
  view: string,
  locals: Record<string, unknown>
): Promise<string> {
  return new Promise((resolve, reject) => {
    app.render(view, locals, (err, html) => (err ? reject(err) : resolve(html)));
  });
}

const router = Router();

// GET /admin  → redirect to the messages dashboard
router.get('/', (_req: Request, res: Response) => {
  res.redirect('/admin/messages');
});

// GET /admin/login
router.get('/login', (req: Request, res: Response) => {
  res.render('login', {
    error: req.query.error != null,
    logout: req.query.logout != null,
  });
});

// POST /admin/login
router.post(
  '/login',
  asyncHandler(async (req: Request, res: Response) => {
    const { username, password } = req.body ?? {};
    const verified = await authService.verifyAdminCredentials(
      typeof username === 'string' ? username.trim() : '',
      typeof password === 'string' ? password : ''
    );
    if (verified) {
      req.session.user = verified.username;
      return req.session.save(() => {
        res.redirect('/admin/messages');
      });
    }
    res.redirect('/admin/login?error');
  })
);

// GET /admin/api/account & PUT /admin/api/account/password (protected)
router.get('/api/account', requireSession, getAccount);
router.put(
  '/api/account/password',
  requireSession,
  validate(changePasswordSchema),
  updateAccountPassword
);

// POST /admin/logout
router.post('/logout', (req: Request, res: Response) => {
  req.session.destroy(() => {
    res.redirect('/admin/login?logout');
  });
});

// ── Website CMS admin pages (session-protected) ───────────────
router.use('/cms', requireSession, cmsViewsRoutes);

// GET /admin/messages  (protected)
// All messages + tags are sent to the client; tag filtering happens instantly
// in the browser (no round-trip), so no server-side tagFilter query is needed.
router.get('/messages', requireSession, async (_req: Request, res: Response) => {
  const messageRepo = AppDataSource.getRepository(ContactMessage);
  const tagRepo = AppDataSource.getRepository(Tag);

  const messages = await messageRepo.find({ order: { createdAt: 'DESC' } });
  const allTags = await tagRepo.find({ order: { id: 'ASC' } });

  res.render('messages', { messages, allTags, colorPresets: TAG_COLOR_PRESETS });
});

// GET /admin/leads  (protected) — enterprise quote / RFQ leads
router.get('/leads', requireSession, async (req: Request, res: Response) => {
  const repo = AppDataSource.getRepository(LeadRfq);

  const filter = ['enterprise', 'estimator', 'hiring'].includes(req.query.filter as string)
    ? (req.query.filter as string)
    : 'all';
  const deployment =
    req.query.deployment === 'Cloud' || req.query.deployment === 'On-Premise'
      ? (req.query.deployment as string)
      : '';

  // Filtered rows for the table.
  const qb = repo.createQueryBuilder('l').orderBy('l.createdAt', 'DESC');
  if (filter === 'enterprise') qb.andWhere('l.activeUsers IS NOT NULL');
  if (filter === 'estimator') qb.andWhere('l.techStack IS NOT NULL');
  if (filter === 'hiring') qb.andWhere('l.squad IS NOT NULL');
  if (deployment) qb.andWhere('l.deploymentType = :d', { d: deployment });
  const leads = await qb.getMany();

  // Pipeline stats across ALL leads (independent of the active filter).
  const enterpriseLeads = await repo
    .createQueryBuilder('l')
    .where('l.activeUsers IS NOT NULL')
    .getMany();
  const pipelineMrr = enterpriseLeads.reduce((sum, l) => sum + (l.estimatedMonthlyCost ?? 0), 0);
  const estimatorCount = await repo
    .createQueryBuilder('l')
    .where('l.techStack IS NOT NULL')
    .getCount();
  const hiringLeads = await repo.createQueryBuilder('l').where('l.squad IS NOT NULL').getMany();
  const hiringMrr = hiringLeads.reduce((sum, l) => sum + (l.monthlyBudget ?? 0), 0);

  res.render('leads', {
    leads,
    filter,
    deployment,
    totalLeads: await repo.count(),
    enterpriseCount: enterpriseLeads.length,
    estimatorCount,
    hiringCount: hiringLeads.length,
    pipelineMrr,
    hiringMrr,
  });
});

// GET /admin/crm  (protected) — pipeline board of all leads across six stages
router.get('/crm', requireSession, async (req: Request, res: Response) => {
  const brand = isBrand(req.query.brand) ? req.query.brand : null;
  const { columns, total } = await crmService.getBoard(brand);
  res.render('crm', {
    columns,
    total,
    activeBrand: brand,
    brandMeta: BRAND_META,
  });
});

/**
 * Parse the analytics range controls from the query string, clamping to safe
 * defaults. `range` is a preset key mapping to a day window; `granularity` is
 * validated against the whitelist the service also enforces.
 */
function parseAnalyticsControls(req: Request): { granularity: Granularity; rangeDays: number } {
  const RANGE_DAYS: Record<string, number> = { '7d': 7, '30d': 30, '90d': 90, '365d': 365 };
  const rangeDays = RANGE_DAYS[req.query.range as string] ?? 90;
  const granularity: Granularity = isGranularity(req.query.granularity)
    ? req.query.granularity
    : 'day';
  return { granularity, rangeDays };
}

// GET /admin/analytics  (protected) — charted analytics dashboard
router.get('/analytics', requireSession, async (req: Request, res: Response) => {
  const { granularity, rangeDays } = parseAnalyticsControls(req);
  const data = await analyticsService.getDashboard(granularity, rangeDays);
  const rangeKey =
    ({ 7: '7d', 30: '30d', 90: '90d', 365: '365d' } as Record<number, string>)[rangeDays] ?? '90d';
  
  const leadRepo = AppDataSource.getRepository(LeadRfq);
  const recentLeads = await leadRepo.find({ order: { createdAt: 'DESC' }, take: 6 });
  const msgRepo = AppDataSource.getRepository(ContactMessage);
  const recentMessages = await msgRepo.find({ order: { createdAt: 'DESC' }, take: 6 });

  res.render('analytics', { data, rangeKey, recentLeads, recentMessages });
});

// GET /admin/api/analytics  (protected) — same dashboard data as JSON (chart refresh)
router.get('/api/analytics', requireSession, async (req: Request, res: Response) => {
  const { granularity, rangeDays } = parseAnalyticsControls(req);
  const data = await analyticsService.getDashboard(granularity, rangeDays);
  res.json({ success: true, data });
});

// GET /admin/api/leads/:id  (protected) — full lead detail for the drawer
router.get('/api/leads/:id', requireSession, async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const lead = await crmService.getLead(id);
  if (!lead) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Lead not found.' },
    });
  }
  res.json({ success: true, data: lead });
});

// PATCH /admin/api/leads/:id/stage  (protected) — move a lead across the pipeline
router.patch('/api/leads/:id/stage', requireSession, async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const { stage } = req.body ?? {};
  if (!isStage(stage)) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_FAILED',
        message: 'Invalid pipeline stage.',
        details: [{ field: 'stage', issue: `stage must be one of: ${STAGES.join(', ')}` }],
      },
    });
  }
  const lead = await crmService.updateStage(id, stage);
  if (!lead) {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Lead not found.' },
    });
  }
  res.json({ success: true, data: lead });
});

// GET /admin/api/leads/:id/notes  (protected) — private staff note thread
router.get('/api/leads/:id/notes', requireSession, async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const notes = await notesService.listNotes(id);
  res.json({ success: true, data: notes });
});

// POST /admin/api/leads/:id/notes  (protected) — append a staff note
router.post('/api/leads/:id/notes', requireSession, async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const parsed = createNoteSchema.safeParse(req.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_FAILED',
        message: issue?.message ?? 'Invalid note',
        details: [{ field: 'body', issue: issue?.message ?? 'Invalid note' }],
      },
    });
  }
  const author = (req.session.user as string) || 'admin';
  try {
    const note = await notesService.addNote(id, author, parsed.data.body);
    res.status(201).json({ success: true, data: note });
  } catch {
    res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Lead not found.' } });
  }
});

// GET /admin/api/leads/:id/quote.pdf  (protected) — branded quotation PDF
router.get('/api/leads/:id/quote.pdf', requireSession, async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const lead = await crmService.getLead(id);
  if (!lead) {
    return res
      .status(404)
      .json({ success: false, error: { code: 'NOT_FOUND', message: 'Lead not found.' } });
  }
  try {
    const quotation = buildQuotation(lead);
    const html = await renderView(req.app, 'quotation', { q: quotation });
    const pdf = await renderHtmlToPdf(html);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="quotation-${quotation.quoteNumber}.pdf"`
    );
    res.send(pdf);
  } catch (err) {
    console.error('Quotation PDF generation failed:', err);
    res.status(500).json({
      success: false,
      error: { code: 'PDF_RENDER_FAILED', message: 'Could not generate the quotation PDF.' },
    });
  }
});

export default router;
