import { z } from 'zod';

/**
 * Validation contract for POST /api/contact/submit.
 *
 * `.strict()` rejects unknown keys so clients cannot smuggle extra fields into
 * the entity. `.trim()` normalizes whitespace before persistence.
 */
export const contactSubmitSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(150, 'Name is too long'),
    email: z
      .string()
      .trim()
      .min(1, 'Email is required')
      .max(255, 'Email is too long')
      .email('Invalid email address format'),
    phoneNumber: z
      .string()
      .trim()
      .max(50, 'Phone number is too long')
      .optional()
      .or(z.literal('')),
    subject: z.string().trim().min(1, 'Subject is required').max(255, 'Subject is too long'),
    message: z
      .string()
      .trim()
      .min(1, 'Message is required')
      .max(5000, 'Message is too long (5000 char max)'),
  })
  .strict();

export type ContactSubmitDTO = z.infer<typeof contactSubmitSchema>;
