# Architecture and operations

[Setup](setup.md) · [Tool reference](board.md) · [Security](../SECURITY.md)

## Request paths

- **Board packet.** The [CLI](../src/scripts/board.ts) and [MCP server](../src/index.ts) share [retrieval](../src/lib/retrieval.ts). They resolve slugs, read the relevant profile rows and return small text libraries or a vector readiness result. The host assistant handles the decision. The server has no decision history feature.
- **Debate.** [Crucible](../src/services/crucible.ts) selects participants, checks their libraries and uses shared plan embeddings where needed. Matching uses cosine distance over the selected expert's rows. The current function materializes those rows for exact ranking, even though the schema also provides HNSW indexes. Up to seven matches above the 0.1 similarity threshold enter each vector-backed prompt.
- **Ingestion.** [Harvester](../src/services/harvester.ts) fetches HTML with a 15-second timeout and 5 MiB limit, extracts body text and writes a raw archive row. Gemini receives up to 10,000 characters for distillation. Optional raw embedding uses up to 5,000 characters. Validated principles are embedded and inserted together. Reviews query principles only. Saving a raw embedding does not add raw archive search.

## Data model

| Object | Purpose |
| --- | --- |
| cor.experts | Unique slug, display name, category, bio, tags and board flag |
| cor.logic_blocks | Principle, content, optional 768-dimensional embedding, era, fidelity and source reference |
| cor.raw_archives | Extracted source text and optional embedding, restricted to maintenance |
| cor.match_logic_blocks | Invoker-rights matching function filtered by expert ID |

Keep the embedding model and dimension consistent across stored profiles and queries. Rebuild and compare a separate copy before switching models. Similarity measures retrieval proximity. It does not establish truth or source quality.

## Maintaining a library

Prefer original principles with traceable sources. Use the [fictional SQL fixture](../examples/board.sql) as a starting point for a text-only library. Existing slugs are skipped. Use distinct slugs and avoid duplicate principle titles per expert.

The optional `npm run seed` reads seeds/experts.json and upserts profiles by slug and blocks by expert and principle. It sends block text to Gemini for embedding and can overwrite existing metadata and embeddings. Review the file and target project before use. Verify stored counts after seeding, since individual failures can be logged while the command continues.

Ingestion writes the archive before distillation finishes. After a failure inspect both tables before retrying. A retry may duplicate an archive or encounter a duplicate principle. Do not assume the final log line proves success.

## Upgrades and recovery

1. Inventory consumers, roles, exposed schemas and migration history. Back up data, schema, policies and grants, and test restoring to an isolated instance.
2. For a new instance, replay top-level timestamped SQL files in order. Never run archived drafts. For an existing instance reconcile applied versions first. Do not replay a fresh install over a live library.
3. Run `npm run check:db` for a synthetic replay and run checks/access.sql against the intended database with an authorized operator. The SQL raises on unexpected access. Verify role restrictions through the actual API too.
4. Verify the counts and packet results for known fixtures. On failure stop reviews, keep access restricted and restore the tested backup in isolation before reconnecting. Do not re-enable broad access as a shortcut.
