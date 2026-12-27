import { PGlite } from '@electric-sql/pglite';
import { vector } from '@electric-sql/pglite-pgvector';
import { readdirSync,readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const db = new PGlite({extensions:{vector}});
await db.exec(`create role anon; create role authenticated; create role authenticator;
  create role service_role bypassrls; create schema extensions;
  grant usage on schema extensions to service_role;
  create extension vector schema extensions;`);
const dir='supabase/migrations/';
for(const file of readdirSync(dir).filter(f=>/^\d+.*sql$/.test(f)).sort()){
  await db.exec(readFileSync(dir+file,'utf8'));
}
await db.exec(readFileSync('checks/access.sql','utf8'));
const v = "'["+[1,...Array(767).fill(0)].join(',')+"]'";
await db.exec(`set role service_role;
 insert into cor.experts(name,slug,category) values ('One','one','Pruner'),('Two','two','Pruner');
 insert into cor.logic_blocks(expert_id,principle,content,embedding,source_ref,era,fidelity)
 select id,'Example','Body',${v},'Fixture','now',3 from cor.experts;
 insert into cor.raw_archives(raw_text) values ('private');
 reset role; set search_path=pg_catalog;`);
for (const role of ['anon','authenticated','cor_reviewer']){
 await db.exec('reset role; set role '+role);
 for(const table of ['experts','logic_blocks','raw_archives']){
   if(role!=='cor_reviewer'||table==='raw_archives')
     await assert.rejects(db.query('select * from cor.'+table),{code:'42501'});
   await assert.rejects(db.query('delete from cor.'+table),{code:'42501'});
 }
}
const result=await db.query(`select m.* from cor.experts e cross join lateral
  cor.match_logic_blocks(${v},0.1,7,e.id) m where e.slug='one'`);
assert.equal(result.rows.length,1);
assert.equal(result.rows[0].expert_id,(await db.query("select id from cor.experts where slug='one'")).rows[0].id);
assert.equal(result.rows[0].source_ref,'Fixture');
assert.equal(result.rows[0].similarity,1);
await db.close();
console.log('Migration replay, role boundaries and retrieval passed');
