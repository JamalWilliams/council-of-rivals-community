import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockQuery, mockSupabase, mockGenerateContent, mockGenerateEmbedding } = vi.hoisted(() => {
  const mockQuery: any = {
    select: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    contains: vi.fn().mockReturnThis(),
  };

  const mockSupabase = {
    from: vi.fn(() => mockQuery),
    rpc: vi.fn(),
  };

  const mockGenerateContent = vi.fn();
  const mockGenerateEmbedding = vi.fn();

  return { mockQuery, mockSupabase, mockGenerateContent, mockGenerateEmbedding };
});

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => mockSupabase,
}));

vi.mock('@google/generative-ai', () => {
  const GoogleGenerativeAI = vi.fn();
  GoogleGenerativeAI.prototype.getGenerativeModel = vi.fn(() => ({
    generateContent: mockGenerateContent,
  }));
  return { GoogleGenerativeAI };
});

vi.mock('../src/services/harvester.js', () => {
  const WisdomHarvester = vi.fn();
  WisdomHarvester.prototype.generateEmbedding = mockGenerateEmbedding;
  return { WisdomHarvester };
});

vi.mock('../src/lib/retrieval.js', () => ({ inspectExpert: vi.fn(async () => null) }));
import { inspectExpert } from '../src/lib/retrieval.js';
import { Crucible, shuffleFisherYates } from '../src/services/crucible.js';

describe('shuffleFisherYates', () => {
  it('returns a permutation without mutating the original array', () => {
    const input = [1, 2, 3, 4, 5];
    const output = shuffleFisherYates(input);
    expect(input).toEqual([1, 2, 3, 4, 5]);
    expect([...output].sort()).toEqual([1, 2, 3, 4, 5]);
  });
});

describe('Crucible.resolveExperts', () => {
  let crucible: Crucible;

  beforeEach(() => {
    crucible = new Crucible();
    vi.clearAllMocks();
    vi.stubEnv('GEMINI_API_KEY', 'fixture');
    vi.stubEnv('COR_BOARD', undefined);

    mockQuery.select.mockReturnThis();
    mockQuery.in.mockReturnThis();
    mockQuery.eq.mockReturnThis();
    mockQuery.limit.mockReturnThis();
    mockQuery.contains.mockReturnThis();

    mockQuery.then = vi.fn((resolve) =>
      resolve({
        data: [
          { id: '1', name: 'Expert 1', category: 'Pruner', bio: 'Bio 1', tags: ['First Principles'] },
          { id: '2', name: 'Expert 2', category: 'Strategist', bio: 'Bio 2', tags: ['Systems Thinking'] },
        ],
        error: null,
      })
    );
    mockGenerateEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    mockSupabase.rpc.mockImplementation((_, args) => ({ data: [{ expert_id: args.p_expert_id, principle: 'P1', content: 'C1' }], error: null }));
    mockGenerateContent.mockResolvedValue({
      response: { text: () => 'Mock critique' },
    });
  });

  it('throws an error for standard mode without expert_ids', async () => {
    await expect(
      crucible.resolveExperts({ plan: 'test', reviewMode: 'standard' })
    ).rejects.toThrow(/expert_ids are required/);
  });

  it('queries by expert_ids for standard mode', async () => {
    await crucible.resolveExperts({
      plan: 'test',
      reviewMode: 'standard',
      expertIds: ['123', '456'],
    });
    expect(mockSupabase.from).toHaveBeenCalledWith('experts');
    expect(mockQuery.in).toHaveBeenCalledWith('id', ['123', '456']);
  });

  it('queries for board defaults when board mode is used without expertIds', async () => {
    await crucible.resolveExperts({ plan: 'test', reviewMode: 'board' });
    expect(mockQuery.eq).toHaveBeenCalledWith('is_board_default', true);
  });

  it('queries by category and limit for round_table mode', async () => {
    await crucible.resolveExperts({
      plan: 'test',
      reviewMode: 'round_table',
      expertCategory: 'Architect',
      expertCount: 4,
    });
    expect(mockQuery.eq).toHaveBeenCalledWith('category', 'Architect');
    expect(mockQuery.limit).toHaveBeenCalledWith(4);
  });

  it('queries by tag for first_principles mode', async () => {
    await crucible.resolveExperts({ plan: 'test', reviewMode: 'first_principles' });
    expect(mockQuery.contains).toHaveBeenCalledWith('tags', ['First Principles']);
    expect(mockQuery.limit).toHaveBeenCalledWith(2);
  });

  it('queries by category Pruner for devil_advocate mode', async () => {
    await crucible.resolveExperts({ plan: 'test', reviewMode: 'devil_advocate' });
    expect(mockQuery.eq).toHaveBeenCalledWith('category', 'Pruner');
    expect(mockQuery.limit).toHaveBeenCalledWith(1);
  });

  it('appends a non-selected wildcard expert when wildcard is true', async () => {
    let call = 0;
    mockQuery.then = vi.fn((resolve) => {
      call += 1;
      if (call === 1) {
        return resolve({
          data: [{ id: '1', name: 'Expert 1', category: 'Pruner', bio: 'Bio 1', tags: [] }],
          error: null,
        });
      }
      return resolve({
        data: [
          { id: '1', name: 'Expert 1', category: 'Pruner', bio: 'Bio 1', tags: [] },
          { id: '99', name: 'Wildcard Expert', category: 'Connector', bio: 'Bio W', tags: [] },
        ],
        error: null,
      });
    });

    const result = await crucible.resolveExperts({
      plan: 'test',
      reviewMode: 'standard',
      expertIds: ['1'],
      wildcard: true,
    });
    expect(result.map((e) => e.id)).toEqual(['1', '99']);
  });
});

describe('Crucible.run', () => {
  let crucible: Crucible;

  beforeEach(async () => {
    vi.resetModules();
    process.argv.push('--allow-one-gemini-debate');
    try {
      const enabled = await import('../src/services/crucible.js');
      crucible = new enabled.Crucible();
    } finally {
      process.argv.pop();
    }
    vi.clearAllMocks();
    vi.stubEnv('GEMINI_API_KEY', 'fixture');
    vi.stubEnv('COR_BOARD', undefined);
    mockQuery.select.mockReturnThis();
    mockQuery.in.mockReturnThis();
    mockQuery.eq.mockReturnThis();
    mockQuery.limit.mockReturnThis();
    mockQuery.contains.mockReturnThis();
    mockGenerateEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    mockSupabase.rpc.mockImplementation((_, args) => ({ data: [{ expert_id: args.p_expert_id, principle: 'P1', content: 'C1' }], error: null }));
    mockGenerateContent.mockResolvedValue({
      response: { text: () => 'Critique body' },
    });
  });

  it('blocks a normal process even with a configured key', async () => {
    await expect(new Crucible().run({ plan: 'Test', reviewMode: 'board' })).rejects.toThrow('disabled');
    expect(mockSupabase.from).not.toHaveBeenCalled();
    expect(mockGenerateContent).not.toHaveBeenCalled();
    expect(mockGenerateEmbedding).not.toHaveBeenCalled();
  });

  it('debates a local board in roster order without any embedding calls', async () => {
    vi.stubEnv('COR_BOARD', 'beta,alpha');
    mockQuery.then = vi.fn(resolve => resolve({data: [
      { id: '1', slug: 'alpha', name: 'Alpha' },
      { id: '2', slug: 'beta', name: 'Beta' },
    ]}));
    vi.mocked(inspectExpert).mockResolvedValueOnce('Stored A').mockResolvedValueOnce('Stored B');
    const report = await crucible.run({ plan: 'Synthetic', reviewMode: 'board' });
    expect(report).toContain('Cross-Critique (Alpha)');
    await expect(crucible.run({ plan: 'Replay', reviewMode: 'board' })).rejects.toThrow('disabled');
    expect(mockGenerateContent).toHaveBeenCalledTimes(4);
    expect(mockGenerateContent.mock.calls[0]?.[0]).toContain('Stored A');
    expect(mockGenerateEmbedding).not.toHaveBeenCalled();
    expect(mockSupabase.rpc).not.toHaveBeenCalled();
  });

  it('embeds the plan only once and includes all 3+ resolved experts in the report', async () => {
    mockQuery.then = vi.fn((resolve) =>
      resolve({
        data: [
          { id: '1', name: 'Alpha', category: 'Pruner', bio: 'Bio A', tags: [] },
          { id: '2', name: 'Beta', category: 'Strategist', bio: 'Bio B', tags: [] },
          { id: '3', name: 'Gamma', category: 'Architect', bio: 'Bio C', tags: [] },
        ],
        error: null,
      })
    );

    const report = await crucible.run({
      plan: 'Launch a tiny SaaS',
      reviewMode: 'round_table',
      expertCount: 3,
      wildcard: false,
    });

    expect(mockGenerateEmbedding).toHaveBeenCalledTimes(1);
    expect(mockSupabase.rpc).toHaveBeenCalledTimes(3);
    expect(report).toContain("### Alpha's Perspective");
    expect(report).toContain("### Beta's Perspective");
    expect(report).toContain("### Gamma's Perspective");
    expect(report).toContain('### Cross-Critique (Beta)');
    expect(report).toContain('### Synthesis');
  });
});
