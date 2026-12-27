import { supabase } from '../config.js';
import { formatBlocks, type Block } from './board.js';

export async function inspectExpert(id: string) {
  const { data, error } = await supabase.from('logic_blocks')
    .select('id,expert_id,embedding').eq('expert_id', id)
    .not('embedding', 'is', null).order('id').limit(1);
  if (error) throw error;
  const sample = data[0];
  if (!sample) {
    const result = await supabase.from('logic_blocks')
      .select('id,expert_id,principle,content,source_ref').eq('expert_id', id).order('id').limit(11);
    if (result.error) throw result.error;
    if (result.data.length > 10 || result.data.some(b => b.expert_id !== id)) {
      throw new Error('Cannot use small-library mode for ' + id);
    }
    return formatBlocks(result.data as Block[]);
  }
  const probe = await supabase.rpc('match_logic_blocks', {
    query_embedding: sample.embedding, match_threshold: 0.1, match_count: 7, p_expert_id: id,
  });
  if (probe.error) throw new Error('Vector preflight failed: ' + probe.error.code);
  const rows = probe.data as Block[];
  if (!rows.some(b => b.id === sample.id) ||
      rows.some(b => b.expert_id !== id || !('source_ref' in b && 'era' in b && 'fidelity' in b))) {
    throw new Error('Vector self-match or provenance check failed for ' + id);
  }
  return null;
}

import { boardSlugs, ordered } from './board.js';

export async function boardPacket(input?: string, includeText = false) {
  const slugs = boardSlugs(input);
  if (!slugs.length) throw new Error('Specify expert slugs or configure COR_BOARD');
  const result = await supabase.from('experts').select('id,slug,name').in('slug', slugs);
  if (result.error) throw result.error;
  return Promise.all(ordered(result.data, slugs).map(async expert => {
    const brief = await inspectExpert(expert.id);
    return {
      name: expert.name, slug: expert.slug,
      retrieval: brief === null ? 'vector self-check passed' : 'stored summaries',
      ...(includeText && brief !== null ? { reference_material: brief } : {}),
    };
  }));
}
