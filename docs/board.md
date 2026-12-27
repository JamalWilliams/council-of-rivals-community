# Reviewing a decision

[Local setup](setup.md) · [Security](../SECURITY.md)

## Connect over stdio

Launch from the repository root with `node --import tsx src/index.ts`. Use a direct Node command so stdout contains protocol messages only. Here is an example for clients supporting mcpServers and cwd. Replace the absolute path. If your client ignores cwd, use a launcher that changes to the project directory first. Keep secrets outside shared client configuration.

```json
{
  "mcpServers": {
    "council": {
      "command": "node",
      "args": ["--import", "tsx", "src/index.ts"],
      "cwd": "/absolute/path/to/council-of-rivals"
    }
  }
}
```

## Default tools

1. Call `list_experts` with `{}` or a category such as `{"category":"Pruner"}`. It returns profile records, including IDs, slugs and metadata. Results are subject to the API row limit.
2. Call `board_packet` using the following arguments. The MCP text result contains a JSON array in the requested order.

```json
{
  "slugs": ["customer-advocate", "operations-lead"],
  "include_text": true
}
```

Omit slugs to use COR_BOARD, a comma-separated list of 1–10 distinct lowercase kebab-case slugs. Missing members cause an error. Omitting include_text gives a readiness check only. The packet never takes a plan or calls Gemini.

For profiles without vectors, a packet can include 1–10 stored principles with source labels and block IDs. Zero or more than ten fails the check. For a profile with any vectors, the server checks a stored vector against its own expert ID, verifies provenance fields and reports readiness only. Unembedded rows in mixed profiles are omitted from vector search.

Ask your assistant to identify conflicting advice, distinguish evidence from assumptions, and name the smallest observation that would change the recommendation. Verify claims before acting. A blank or generic source label is not a citation.

## Optional Gemini debate

Use only after approving the provider, cost and data for one decision. Set GEMINI_API_KEY for a dedicated process. Append `--allow-one-gemini-debate` to the Node arguments above for that launch only. Do not save the flag in an auto-restarting launcher. The first call entering the debate consumes the opt-in, even on failure. Close the process afterward. A key alone never enables this tool.

Example arguments for `run_crucible`:

```json
{
  "review_mode": "board",
  "plan": "Should the shop offer Saturday pickup for one month?",
  "wildcard": false
}
```

| Mode | Selection |
| --- | --- |
| standard (default) | Requires expert_ids, up to ten UUIDs |
| board | Explicit IDs, otherwise COR_BOARD in configured order, otherwise database defaults |
| round_table | Optional expert_category, default three profiles |
| outsider | Random sample, default three. Domain differences are not guaranteed. |
| first_principles | First Principles tag, default two |
| synthesizer | Systems Thinking tag, default two |
| devil_advocate | Pruner category, default one |

Use expert_count from 1–10 for count-based modes. Plans accept 1–16,000 trimmed characters. Wildcard defaults off for board and on otherwise. It may add one extra participant. Explicit UUID queries and database defaults do not guarantee order. For a predictable second seat, use COR_BOARD without IDs or a wildcard.

A solo review generates one critique. With N participants, the server requests N parallel critiques, a cross-critique from seat two and a synthesis. A six-seat review therefore requests eight generations. If any selected profile has vectors, the plan also goes to the embedding model once. Failure can leave a partial set of billable requests.

## Administrative tools

Only enable COR_ADMIN=true in a separately authorized maintenance process with service credentials. A review token keeps these tools disabled. All input objects reject unknown keys.

| Tool | Required inputs | Optional inputs |
| --- | --- | --- |
| create_expert | name, slug, category | bio, tags |
| update_expert_metadata | expert_id and at least one changed field | is_board_default, category, tags |
| ingest_expert | expert_id and approved HTTP(S) url | era, fidelity (1–5), embed_raw |

Categories are Pruner, Connector, Architect and Strategist. See [the input schemas](../src/lib/schemas.ts) for exact limits. Ingestion can incur charges independently of the debate flag. Read [maintenance and recovery](architecture.md) first.
