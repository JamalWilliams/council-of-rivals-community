export function boardSlugs(value = process.env.COR_BOARD) {
  if (value === undefined) return [];
  const slugs = value.split(',').map(s => s.trim());
  if (slugs.length > 10 || new Set(slugs).size !== slugs.length ||
      slugs.some(s => !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s))) {
    throw new Error('Choose 1–10 distinct expert slugs');
  }
  return slugs;
}

export function ordered<T extends { slug: string }>(rows: T[], slugs: string[]) {
  return slugs.map(slug => {
    const row = rows.find(x => x.slug === slug);
    if (!row) throw new Error('Missing board member: ' + slug);
    return row;
  });
}

export interface Block {
  id: string;
  expert_id: string;
  principle: string;
  content: string;
  source_ref: string | null;
}

export function formatBlocks(rows: Block[]) {
  if (!rows.length) throw new Error('No principles available');
  return rows.map(b => '- ' + b.principle + ': ' + b.content +
    ' [' + (b.source_ref?.trim() || 'unsourced summary') + ' / ' + b.id + ']').join('\n');
}
