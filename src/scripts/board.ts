import { boardPacket } from '../lib/retrieval.js';

const args = process.argv.slice(2);
const slugs = args.filter(x => x !== '--brief');
try {
  const roster = await boardPacket(slugs.length ? slugs.join(',') : undefined, args.includes('--brief'));
  console.log(JSON.stringify(roster, null, 2));
} catch (e) {
  console.error(e instanceof Error ? e.message : 'Database check failed');
  process.exitCode = 1;
}
