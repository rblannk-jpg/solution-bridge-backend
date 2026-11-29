import { z } from 'zod';

export const newsletterSubscribeSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email is required')
    .max(255, 'Email is too long')
    .email('Please provide a valid email address')
    .transform((v) => v.toLowerCase()),
});

export type NewsletterSubscribeDTO = z.infer<typeof newsletterSubscribeSchema>;
