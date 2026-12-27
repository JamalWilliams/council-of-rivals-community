import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
const client = new Client({name:'smoke',version:'1'});
const errors=[];
client.onerror = e => errors.push(e);
try {
  await client.connect(new StdioClientTransport({command: process.execPath,
    args:['--import','tsx','src/index.ts'], env:{PATH:process.env.PATH,
      SUPABASE_URL:'http://127.0.0.1:54321',SUPABASE_PUBLISHABLE_KEY:'fixture',
      COR_REVIEW_TOKEN:'fixture',COR_ADMIN:'false'}}));
  const tools = await client.listTools();
  assert.deepEqual(tools.tools.map(t=>t.name).sort(), ['board_packet','list_experts']);
  const debate = await client.callTool({name:'run_crucible',arguments:{plan:'test',review_mode:'board'}});
  assert.equal(debate.isError,true);
  assert.match(debate.content[0].text,/Gemini debate disabled/);
  const result = await client.callTool({name:'create_expert',arguments:{}});
  assert.equal(result.isError,true);
  assert.match(result.content[0].text,/Read-only/);
  assert.deepEqual(errors,[]);
} finally { await client.close(); }
