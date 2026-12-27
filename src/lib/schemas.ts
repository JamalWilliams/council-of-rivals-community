import { z } from 'zod';

export const ExpertCategorySchema = z.enum([
  'Pruner',
  'Connector',
  'Architect',
  'Strategist',
]);

export const ReviewModeSchema = z.enum([
  'standard',
  'board',
  'round_table',
  'outsider',
  'first_principles',
  'synthesizer',
  'devil_advocate',
]);

const HttpUrlSchema = z
  .string()
  .url()
  .refine(
    (value) => {
      try {
        const protocol = new URL(value).protocol;
        return protocol === 'http:' || protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'URL must use http or https protocol' }
  );

export const CreateExpertSchema = z.strictObject({
  name: z.string().trim().min(1).max(120),
  category: ExpertCategorySchema,
  bio: z.string().max(4000).optional(),
  tags: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'slug must be lowercase kebab-case'),
});

export const ListExpertsSchema = z
  .strictObject({
    category: ExpertCategorySchema.optional(),
  })
  .optional();

export const IngestExpertSchema = z.strictObject({
  expert_id: z.string().uuid(),
  url: HttpUrlSchema,
  era: z.string().trim().min(1).max(60).optional(),
  fidelity: z.number().int().min(1).max(5).optional(),
  embed_raw: z.boolean().optional(),
});

export const RunCrucibleSchema = z.strictObject({
  plan: z.string().trim().min(1).max(16000),
  review_mode: ReviewModeSchema.optional(),
  expert_ids: z.array(z.string().uuid()).max(10).optional(),
  expert_category: ExpertCategorySchema.optional(),
  expert_count: z.number().int().min(1).max(10).optional(),
  wildcard: z.boolean().optional(),
});

export const UpdateExpertMetadataSchema = z
  .strictObject({
    expert_id: z.string().uuid(),
    is_board_default: z.boolean().optional(),
    category: ExpertCategorySchema.optional(),
    tags: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  })
  .refine(
    (data) =>
      data.is_board_default !== undefined ||
      data.category !== undefined ||
      data.tags !== undefined,
    { message: 'At least one metadata field must be provided' }
  );

export const BoardPacketSchema = z.strictObject({
  slugs: z.array(z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)).min(1).max(10).optional(),
  include_text: z.boolean().optional(),
});
