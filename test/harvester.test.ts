import { describe, it, expect, vi, beforeEach } from 'vitest';

const {
  mockAxiosGet,
  mockInsert,
  mockFrom,
  mockGenerateContent,
  mockEmbedContent,
  mockBatchEmbedContents,
} = vi.hoisted(() => {
  const mockInsert = vi.fn().mockResolvedValue({ error: null });
  const mockFrom = vi.fn(() => ({ insert: mockInsert }));
  return {
    mockAxiosGet: vi.fn(),
    mockInsert,
    mockFrom,
    mockGenerateContent: vi.fn(),
    mockEmbedContent: vi.fn(),
    mockBatchEmbedContents: vi.fn(),
  };
});

vi.mock('axios', () => ({ default: { get: mockAxiosGet } }));
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ from: mockFrom }),
}));
vi.mock('@google/generative-ai', () => {
  const GoogleGenerativeAI = vi.fn();
  GoogleGenerativeAI.prototype.getGenerativeModel = vi.fn(() => ({
    generateContent: mockGenerateContent,
    embedContent: mockEmbedContent,
    batchEmbedContents: mockBatchEmbedContents,
  }));
  return { GoogleGenerativeAI };
});

import { WisdomHarvester } from '../src/services/harvester.js';

describe('WisdomHarvester', () => {
  let harvester: WisdomHarvester;

  beforeEach(() => {
    harvester = new WisdomHarvester();
    vi.clearAllMocks();
    mockInsert.mockResolvedValue({ error: null });
    mockAxiosGet.mockResolvedValue({
      data: '<html><body><nav>Menu</nav><main>Core insight</main><footer>Foot</footer></body></html>',
    });
    mockGenerateContent.mockResolvedValue({
      response: {
        text: () =>
          JSON.stringify([
            { principle: 'First Principles', content: 'Decompose to base truths.' },
            { principle: 'Subtract First', content: 'Remove friction before adding features.' },
          ]),
      },
    });
    mockBatchEmbedContents.mockResolvedValue({
      embeddings: [{ values: [0.1, 0.2] }, { values: [0.3, 0.4] }],
    });
  });

  it('scrapes with timeout, size guard, and strips noise elements', async () => {
    const text = await harvester.scrape('https://example.com/post');
    expect(text).toBe('Core insight');
    expect(mockAxiosGet).toHaveBeenCalledWith(
      'https://example.com/post',
      expect.objectContaining({
        timeout: 15_000,
        maxContentLength: 5 * 1024 * 1024,
      })
    );
  });

  it('keeps nested text in order and skips document metadata and hidden code', async () => {
    mockAxiosGet.mockResolvedValueOnce({ data:
      '<title>Title</title><header>Skip</header><p>One <b>two</b> &amp; three</p><script>Skip</script>' });
    expect(await harvester.scrape('https://example.com')).toBe('One two & three');
  });

  it('validates distilled logic blocks with Zod', async () => {
    mockGenerateContent.mockResolvedValueOnce({
      response: { text: () => JSON.stringify([{ wrong: 'shape' }]) },
    });
    await expect(harvester.distill('raw text')).rejects.toThrow();
  });

  it('uses batchEmbedContents and bulk-inserts logic blocks during ingest', async () => {
    const result = await harvester.ingest('exp-1', 'https://example.com/post', '2026', 4, false);
    expect(result).toEqual({ blocksCount: 2 });
    expect(mockBatchEmbedContents).toHaveBeenCalledTimes(1);
    expect(mockFrom).toHaveBeenCalledWith('raw_archives');
    expect(mockFrom).toHaveBeenCalledWith('logic_blocks');
    expect(mockInsert).toHaveBeenCalledTimes(2);
    expect(mockInsert.mock.calls[1]![0]).toHaveLength(2);
  });

  it('requests 768 output dimensions and normalizes oversized embeddings', async () => {
    mockEmbedContent.mockResolvedValueOnce({
      embedding: { values: new Array(1024).fill(1) },
    });
    const vec = await harvester.generateEmbedding('test');
    expect(vec).toHaveLength(768);
    expect(mockEmbedContent).toHaveBeenCalledWith(
      expect.objectContaining({ outputDimensionality: 768 })
    );
    const norm = Math.hypot(...vec);
    expect(norm).toBeCloseTo(1, 5);
  });
});
