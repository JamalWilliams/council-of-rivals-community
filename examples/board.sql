-- Fictional profiles for a disposable local database. No API calls.
with profiles as (
  insert into cor.experts(name,slug,category,bio,tags)
  values ('Customer advocate','customer-advocate','Connector','Checks buyer evidence.',array['First Principles']),
         ('Operations lead','operations-lead','Pruner','Tests delivery constraints.',array['Systems Thinking'])
  on conflict (slug) do nothing
  returning id,slug
)
insert into cor.logic_blocks(expert_id,principle,content,source_ref)
select id, case slug when 'customer-advocate' then 'Check demand' else 'Count the work' end,
  case slug when 'customer-advocate' then 'Which customers have asked for Saturday pickup?'
    else 'Who handles late pickups after closing?' end,
  'Synthetic example'
from profiles;
