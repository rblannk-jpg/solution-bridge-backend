import { z } from 'zod';

/** Body contract for POST /admin/api/leads/:id/notes. Author is taken from the
 *  session, never the client. */
export const createNoteSchema = z
  .object({
    body: z
      .string()
      .trim()
      .min(1, 'Note cannot be empty')
      .max(5000, 'Note is too long (5000 char max)'),
  })
  .strict();

export type CreateNoteDTO = z.infer<typeof createNoteSchema>;
