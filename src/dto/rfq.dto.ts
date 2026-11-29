import { z } from 'zod';

/**
 * Validation contract for POST /api/rfq/submit — the public lead / RFQ capture
 * endpoint backed by the `lead_rfqs` table.
 *
 * `status` is intentionally NOT accepted from the client; the pipeline stage is
 * server-owned and defaults to 'new'. `solutionId` is coerced from the string
 * that JSON forms often send, then constrained to a positive integer.
 */
export const rfqSubmitSchema = z
  .object({
    companyName: z.string().trim().max(200, 'Company name is too long').optional().or(z.literal('')),
    contactName: z.string().trim().max(150, 'Contact name is too long').optional().or(z.literal('')),
    email: z
      .string()
      .trim()
      .min(1, 'Email is required')
      .max(255, 'Email is too long')
      .email('Invalid email address format'),
    phoneNumber: z.string().trim().max(50, 'Phone number is too long').optional().or(z.literal('')),
    solutionId: z.coerce
      .number({ message: 'solutionId must be a number' })
      .int('solutionId must be an integer')
      .positive('solutionId must be positive')
      .optional(),
    requirements: z
      .string()
      .trim()
      .max(5000, 'Requirements are too long (5000 char max)')
      .optional()
      .or(z.literal('')),
    budgetRange: z.string().trim().max(100, 'Budget range is too long').optional().or(z.literal('')),

    // Originating brand (from the web app's active-brand cookie). Server-owned
    // pipeline stage is NOT accepted here; only the brand tag is captured.
    brand: z.enum(['solutionbridge', 'clevcoders']).optional(),

    // ── Enterprise-quote wizard inputs (server recomputes tier + cost) ──────
    activeUsers: z.coerce
      .number({ message: 'activeUsers must be a number' })
      .int('activeUsers must be an integer')
      .min(1, 'activeUsers must be at least 1')
      .max(10_000_000, 'activeUsers is unrealistically large')
      .optional(),
    complianceStandards: z
      .array(z.enum(['ISO_27001', 'FERPA']))
      .max(2)
      .optional(),
    deploymentType: z.enum(['Cloud', 'On-Premise']).optional(),

    // ── Build-estimator inputs (server recomputes sprints + cost) ───────────
    techStack: z.enum(['web', 'flutter', 'fullstack']).optional(),
    buildModules: z
      .array(z.enum(['auth', 'payments', 'websockets', 'ai_bot']))
      .max(4)
      .optional(),

    // ── Hiring-squad inputs (server recomputes monthly budget) ──────────────
    squad: z.enum(['squad_a', 'squad_b', 'squad_c']).optional(),
    commitmentMonths: z.union([z.literal(3), z.literal(6), z.literal(12)]).optional(),
    engineers: z.coerce.number().int().min(1).max(4).optional(),
    ctoDays: z.union([z.literal(2), z.literal(4), z.literal(8)]).optional(),
    includeDesigner: z.boolean().optional(),
    includeQa: z.boolean().optional(),
    includeBackend: z.boolean().optional(),
    includeAudit: z.boolean().optional(),
    includeHiringSupport: z.boolean().optional(),
  })
  .strict();

export type RfqSubmitDTO = z.infer<typeof rfqSubmitSchema>;
