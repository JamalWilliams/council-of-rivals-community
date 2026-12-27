import { describe, it, expect } from 'vitest';
import {
  CreateExpertSchema,
  IngestExpertSchema,
  ListExpertsSchema,
  RunCrucibleSchema,
  UpdateExpertMetadataSchema,
} from '../src/lib/schemas.js';

const UUID = '11111111-1111-4111-8111-111111111111';

describe('MCP tool Zod schemas', () => {
  it('validates CreateExpertSchema and rejects invalid slugs', () => {
    expect(
      CreateExpertSchema.parse({
        name: 'Evidence Reviewer',
        category: 'Connector',
        slug: 'evidence-reviewer',
      }).slug
    ).toBe('evidence-reviewer');

    expect(() =>
      CreateExpertSchema.parse({
        name: 'Bad',
        category: 'Connector',
        slug: 'Not Valid!',
      })
    ).toThrow();
  });

  it('allows empty ListExpertsSchema input', () => {
    expect(ListExpertsSchema.parse(undefined)).toBeUndefined();
    expect(ListExpertsSchema.parse({ category: 'Pruner' })).toEqual({ category: 'Pruner' });
  });

  it('accepts only http/https URLs in IngestExpertSchema', () => {
    expect(
      IngestExpertSchema.parse({
        expert_id: UUID,
        url: 'https://example.com/article',
        fidelity: 5,
      }).url
    ).toBe('https://example.com/article');

    expect(() =>
      IngestExpertSchema.parse({
        expert_id: UUID,
        url: 'file:///etc/passwd',
      })
    ).toThrow(/http or https/);

    expect(() =>
      IngestExpertSchema.parse({
        expert_id: 'not-a-uuid',
        url: 'https://example.com',
      })
    ).toThrow();
  });

  it('rejects misspelled tool options instead of silently applying defaults', () => {
    expect(() => RunCrucibleSchema.parse({ plan: 'Review', wild_card: false })).toThrow();
    expect(RunCrucibleSchema.parse({ plan: 'Review', wildcard: false }).wildcard).toBe(false);
  });

  it('validates RunCrucibleSchema bounds', () => {
    expect(
      RunCrucibleSchema.parse({ plan: 'Launch MVP', review_mode: 'board', expert_count: 3 }).expert_count
    ).toBe(3);

    expect(() => RunCrucibleSchema.parse({ plan: '   ' })).toThrow();
    expect(() => RunCrucibleSchema.parse({ plan: 'Valid', expert_count: 99 })).toThrow();
  });

  it('requires at least one metadata field in UpdateExpertMetadataSchema', () => {
    expect(() => UpdateExpertMetadataSchema.parse({ expert_id: UUID })).toThrow(
      /At least one metadata field/
    );
    expect(
      UpdateExpertMetadataSchema.parse({ expert_id: UUID, is_board_default: true }).is_board_default
    ).toBe(true);
  });
});
