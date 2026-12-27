-- Enable pgvector extension
create schema if not exists extensions;
create extension if not exists vector with schema extensions;

-- Create cor schema
create schema if not exists cor;

-- Expert Categories Enum
create type cor.expert_category as enum ('Pruner', 'Connector', 'Architect', 'Strategist');

-- Experts Table
create table cor.experts (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    slug text not null unique,
    category cor.expert_category not null,
    bio text,
    tags text[] default '{}',
    created_at timestamp with time zone default now(),
    updated_at timestamp with time zone default now()
);

-- Logic Blocks Table (Distilled Principles)
create table cor.logic_blocks (
    id uuid primary key default gen_random_uuid(),
    expert_id uuid references cor.experts(id) on delete cascade,
    principle text not null,
    content text not null,
    embedding extensions.vector(768),
    era text,
    source_ref text,
    fidelity int check (fidelity between 1 and 5),
    created_at timestamp with time zone default now()
);

-- Raw Archives Table (Cold Storage)
create table cor.raw_archives (
    id uuid primary key default gen_random_uuid(),
    expert_id uuid references cor.experts(id) on delete cascade,
    raw_text text not null,
    embedding extensions.vector(768),
    created_at timestamp with time zone default now()
);

-- Add unique constraint to logic_blocks for upsert support
alter table cor.logic_blocks add constraint unique_expert_principle unique (expert_id, principle);

ALTER TABLE cor.experts ADD COLUMN is_board_default BOOLEAN DEFAULT false NOT NULL;

create index logic_blocks_expert_id_idx
  ON cor.logic_blocks (expert_id);

create index logic_blocks_embedding_hnsw_idx
  ON cor.logic_blocks USING hnsw (embedding extensions.vector_cosine_ops);

create index raw_archives_embedding_hnsw_idx
  ON cor.raw_archives USING hnsw (embedding extensions.vector_cosine_ops);

grant usage on schema cor, extensions to service_role;
grant select, insert, update, delete on all tables in schema cor to service_role;

create role cor_reviewer nologin;
grant cor_reviewer to authenticator;
revoke all on schema cor from public, anon, authenticated;
revoke all on all tables in schema cor from public, anon, authenticated;
revoke all on all routines in schema cor from public, anon, authenticated;
revoke all on all sequences in schema cor from public, anon, authenticated;
alter default privileges for role postgres in schema cor revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema cor revoke all on routines from anon, authenticated;
alter default privileges for role postgres in schema cor revoke all on sequences from anon, authenticated;

alter table cor.experts enable row level security;
alter table cor.logic_blocks enable row level security;
alter table cor.raw_archives enable row level security;
grant usage on schema cor, extensions to cor_reviewer;
grant select on cor.experts, cor.logic_blocks to cor_reviewer;
create policy review_experts on cor.experts for select to cor_reviewer using (true);
create policy review_blocks on cor.logic_blocks for select to cor_reviewer using (true);

create or replace function cor.match_logic_blocks(
 query_embedding extensions.vector, match_threshold float, match_count int, p_expert_id uuid
) returns table(id uuid, expert_id uuid, principle text, content text, era text,
                fidelity int, source_ref text, similarity float)
language sql stable security invoker set search_path = '' as $$
  -- Materialize the small per-expert set before ranking to avoid ANN filter starvation.
  with candidates as materialized (
    select b.*, b.embedding OPERATOR(extensions.<=>) query_embedding as distance
    from cor.logic_blocks b where b.expert_id = p_expert_id and b.embedding is not null
  )
  select b.id,b.expert_id,b.principle,b.content,b.era,b.fidelity,b.source_ref,1-b.distance
  from candidates b where 1-b.distance > match_threshold
  order by b.distance,b.id limit match_count
$$;
revoke all on function cor.match_logic_blocks(extensions.vector,float,int,uuid) from public,anon,authenticated;
grant execute on function cor.match_logic_blocks(extensions.vector,float,int,uuid) to cor_reviewer,service_role;
