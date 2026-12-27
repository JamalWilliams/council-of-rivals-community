import { describe, it, expect, vi, beforeEach } from 'vitest';
import { boardSlugs, ordered } from '../src/lib/board.js';
import { inspectExpert } from '../src/lib/retrieval.js';
const db = vi.hoisted(() => {
  const q: any = { rpc: vi.fn(), limit: vi.fn() };
  for (const key of ['from','select','eq','not','order']) q[key] = vi.fn().mockReturnThis();
  return q;
});
vi.mock('../src/config.js', () => ({ supabase: db }));
describe('Board readiness', () => {
  beforeEach(() => vi.clearAllMocks());
  it('preserves the panel and refuses unknown or duplicate members', () => {
    expect(ordered([{slug:'b'},{slug:'a'}],boardSlugs('a,b'))[0]?.slug).toBe('a');
    expect(() => ordered([],['a'])).toThrow();
    expect(() => boardSlugs('a,a')).toThrow();
    expect(() => boardSlugs('')).toThrow();
  });
  it('uses stored principles without embeddings or RPC and flags blank sources', async () => {
    db.limit.mockResolvedValueOnce({data:[]}).mockResolvedValueOnce({data:[
      {id:'p',expert_id:'e',principle:'One',content:'Two',source_ref:' '},
    ]});
    expect(await inspectExpert('e')).toContain('unsourced summary');
    expect(db.rpc).not.toHaveBeenCalled();
  });
  it('blocks profiles with no principles', async () => {
    db.limit.mockResolvedValue({data:[]});
    await expect(inspectExpert('e')).rejects.toThrow('No principles');
  });
  it('blocks broken vector RPC and cross-expert leakage', async () => {
    db.limit.mockResolvedValue({data:[{id:'p',embedding:'[1]'}]});
    db.rpc.mockResolvedValueOnce({error:{code:'42883'}});
    await expect(inspectExpert('e')).rejects.toThrow('42883');
    const row = {id:'p',expert_id:'e',era:null,fidelity:null,source_ref:null};
    db.rpc.mockResolvedValueOnce({data:[row,{...row,expert_id:'other'}]});
    await expect(inspectExpert('e')).rejects.toThrow('provenance');
    db.rpc.mockResolvedValueOnce({data:[row]});
    expect(await inspectExpert('e')).toBeNull();
  });
});
