import { z } from 'zod';

/** Suggested preset pill colors surfaced in the admin color picker. Tags may
 *  use any valid 6-digit hex; these are just convenient starting points. */
export const TAG_COLOR_PRESETS = [
  '#0284c7', // Enterprise blue
  '#7c3aed', // MVP violet
  '#059669', // Won green
  '#dc2626', // Urgent red
  '#d97706', // Warning amber
  '#0891b2', // Info cyan
  '#db2777', // Rose
  '#475569', // Slate
] as const;

/** Default pill color when none is supplied. */
export const DEFAULT_TAG_COLOR = '#0284c7';

/** A tag color must be a 6-digit hex string like '#0284c7'. Normalized to
 *  lowercase so equality/sorting is stable regardless of input casing. */
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const colorSchema = z
  .string()
  .trim()
  .regex(HEX_COLOR, 'Color must be a 6-digit hex value like #0284c7')
  .transform((s) => s.toLowerCase())
  .default(DEFAULT_TAG_COLOR);

export const createTagSchema = z
  .object({
    name: z.string().trim().min(1, 'Tag name is required').max(100, 'Tag name is too long'),
    color: colorSchema,
  })
  .strict();

export const updateTagSchema = z
  .object({
    name: z.string().trim().min(1, 'Tag name is required').max(100, 'Tag name is too long'),
    color: colorSchema.optional(),
  })
  .strict();

/** :id / :msgId / :tagId path params — always positive integers. */
export const idParamSchema = z.object({
  id: z.coerce.number().int().positive('Invalid id'),
});

export const messageTagParamsSchema = z.object({
  msgId: z.coerce.number().int().positive('Invalid message id'),
  tagId: z.coerce.number().int().positive('Invalid tag id'),
});

export type CreateTagDTO = z.infer<typeof createTagSchema>;
export type UpdateTagDTO = z.infer<typeof updateTagSchema>;
