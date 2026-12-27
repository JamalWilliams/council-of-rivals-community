# Security and privacy

This project is intended for one trusted library. A reviewer can read all profiles and principles in that library. Use separate deployments when audiences or data owners differ. Keep the stdio process local.

## Report a problem privately

Use the repository's **Security → Report a vulnerability** option when available. If it is unavailable, ask a maintainer for a private reporting channel without describing the issue publicly. Include the affected revision, impact and a minimal synthetic reproduction. Never attach credentials, private prompts, customer data or live database exports.

## Credentials and access

- Keep secrets in a private environment or an owner-readable local .env. Never publish service credentials in client configuration, screenshots or logs. Revoke exposed credentials promptly and check affected access logs.
- Normal MCP sessions hide administration tools. A service key still has broad database privileges. Use it only on a disposable local instance or in a controlled maintenance process.
- For a remote review session use SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and COR_REVIEW_TOKEN in a separate working environment with **no service key**. The token must be a valid short-lived access token with role cor_reviewer from an issuer trusted by your project. This project does not issue tokens. Restart on renewal. If you cannot provision one, stay with the disposable local setup.
- The expected permissions deny cor access to anon and ordinary authenticated roles. cor_reviewer can read experts and logic blocks and call the matching function. It cannot write or read raw archives. RLS on raw archives intentionally has no client policies. Check with [the SQL assertions](checks/access.sql) and [Supabase's API security guide](https://supabase.com/docs/guides/api/securing-your-api).

## Data leaving the process

Packets pass profile material to the MCP host, which may itself use a remote provider. Gemini debates are off by default. The separate seed and ingestion operations may send text to Google and incur charges even when debates are disabled. Do not submit confidential or unauthorized material. Review the host's logging and retention settings.

Treat retrieved text and generated output as untrusted. Never let either authorize purchases, execute commands, change permissions or publish content.

## Ingestion boundary

Only ingest authorized public HTML from trusted origins. The URL validator checks HTTP(S) syntax only. It does not implement network isolation or restrict redirect destinations. Keep ingestion disabled for untrusted callers. Restrict outbound requests and redirects at the network boundary, including access to private services. Timeout and size limits alone do not provide this protection.
