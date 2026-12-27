import { PGlite } from '@electric-sql/pglite';
import { vector } from '@electric-sql/pglite-pgvector';
import { readFileSync, readdirSync } from 'node:fs';
import { formatBlocks, type Block } from '../src/lib/board.js';

const db = new PGlite({ extensions: { vector } });
try {
  await db.exec(`create role anon; create role authenticated; create role authenticator;
    create role service_role bypassrls; create schema extensions;
    create extension vector schema extensions;`);
  const dir = 'supabase/migrations/';
  for (const file of readdirSync(dir).filter(f => /^\d+.*\.sql$/.test(f)).sort()) {
    await db.exec(readFileSync(dir + file, 'utf8'));
  }
  await db.exec(readFileSync('examples/board.sql', 'utf8'));
  await db.exec('set role cor_reviewer');
  const { rows } = await db.query<Block & { name: string }>(
    'select e.name,b.* from cor.experts e join cor.logic_blocks b on b.expert_id=e.id order by e.slug'
  );
  if (rows.length !== 2) throw new Error('Expected two synthetic principles');
  console.log('Should our shop offer Saturday pickup?');
  for (const row of rows) console.log(row.name + '\n' + formatBlocks([row]));
} finally {
  await db.close();
}
