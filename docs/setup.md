# From the demo to a persistent library

[Back to the project](../README.md) · [MCP configuration](board.md)

Start with `npm ci` and `npm run demo` from the repository root. For a persistent setup use a fresh checkout, Node.js 22.12+, the [Supabase CLI and a Docker-compatible runtime](https://supabase.com/docs/guides/local-development/cli/getting-started), and a local PostgreSQL client with psql.

## 1. Start an isolated local instance

The repository already contains Supabase configuration. Start Docker, then run:

```sh
supabase start
supabase status
```

On first start, verify the ordered migrations completed. The API schemas must include `cor` and pgvector must be installed in `extensions`. The migrations expect Supabase's built-in roles. Avoid running them on a shared database. Stop on any migration error. A partial setup can have incorrect privileges.

## 2. Load a fictional board

Use the **local** database URL shown by the CLI. The default local example below targets loopback. Adjust it if your CLI shows another port or database. Never run it against an existing production project.

```sh
psql 'postgresql://postgres:postgres@127.0.0.1:54322/postgres' -v ON_ERROR_STOP=1 -f checks/access.sql
psql 'postgresql://postgres:postgres@127.0.0.1:54322/postgres' -v ON_ERROR_STOP=1 -f examples/board.sql
```

The example inserts two new profiles and one principle per new profile. Existing slugs are skipped. Do not run `npm run seed` for this tutorial. That command has a separate paid embedding path.

## 3. Configure the local client

Copy the template only if you have no existing configuration.

```sh
cp -n .env.example .env
chmod 600 .env
```

Set SUPABASE_URL to the local API URL, not the database URL. Put the local service_role key in SUPABASE_SERVICE_ROLE_KEY for this disposable instance only. Keep the example COR_BOARD value. Leave Gemini unset and COR_ADMIN false. The server loads .env from its working directory. Environment variables already set in your shell take precedence.

```sh
npm run board
npm run board -- --brief
npm run board -- operations-lead customer-advocate --brief
```

Expect two profiles with retrieval set to “stored summaries”. The second command includes the questions from the demo. The third reverses the order for that invocation. Add `--silent` immediately after `npm` if you need bare JSON on stdout.

## 4. Connect and stop

Follow the [stdio instructions](board.md). End the server process when finished. Run `supabase stop` to stop the local services. Database resets can destroy local data. Export anything valuable first.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Missing URL or key | Check the process working directory, .env and inherited variables. Do not paste credentials into a ticket. |
| Schema unavailable or permission denied | Check the API URL, exposed schemas, migration completion, token expiry and role. Do not grant broad public access. |
| Missing board member | Compare exact slugs with list_experts. A display name or UUID is not a slug. |
| No principles available | Check whether the profile has any blocks. The example SQL skips pre-existing slugs. |
| Vector check failed | Confirm the final RPC is installed, the extension lives in extensions and sample vectors match the stored dimension. |
| Empty summaries for a vector profile | Expected. A packet only tests vector retrieval. Use the text-only fixture to demonstrate summaries. |
| Server appears idle | Stdio waits for an MCP client. Test with `node checks/stdio.mjs`. Avoid launch wrappers that print banners on stdout. |
| No run_crucible tool | Expected in normal sessions. See the [one-time debate instructions](board.md). |
