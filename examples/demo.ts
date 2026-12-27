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
  const classics = process.argv.includes('--classics');
  const fixture = readFileSync(classics ? 'seeds/classics.sql' : 'examples/board.sql', 'utf8');
  await db.exec(fixture);
  if (classics) await db.exec(fixture); // A second import must not duplicate the profiles.

  await db.exec('set role cor_reviewer');
  const { rows } = await db.query<Block & { name: string }>(
    'select e.name,b.* from cor.experts e join cor.logic_blocks b on b.expert_id=e.id order by e.slug, b.principle'
  );
  if (rows.length !== (classics ? 9 : 2)) throw new Error('Unexpected library size');
  if (classics) {
    for (const [name, edition] of Object.entries({
      'Marcus Aurelius': '2680', 'Sun Tzu': '132', 'Niccolò Machiavelli': '1232',
    })) {
      const entries = rows.filter(row => row.name === name);
      if (entries.length !== 3 || new Set(entries.map(row => row.source_ref)).size !== 3 ||
          entries.some(row => !row.source_ref?.endsWith('https://www.gutenberg.org/ebooks/' + edition))) {
        throw new Error('Missing or incorrect passage references for ' + name);
      }
    }
  }
  console.log('Should our shop offer Saturday pickup?');
  for (const row of rows) console.log(row.name + '\n' + formatBlocks([row]));
} finally {
  await db.close();
}
