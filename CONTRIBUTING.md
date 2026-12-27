# Contributing

Start from a fresh checkout with Node.js 22.12+ and npm. Use a short-lived branch and synthetic examples. The standard checks need no Supabase account, Docker or Gemini key.

```sh
npm ci
npm run demo
npm run demo:classics
npm run typecheck
npm test
npm run check:db
node checks/stdio.mjs
npm audit
```

The demo verifies a two-person text library. Vitest covers the application with mocked providers. The database check replays migrations in memory, checks role restrictions and tests vector retrieval. The stdio check starts a local server with fixture credentials and verifies default tool discovery and denial of disabled operations. The audit contacts the npm registry.

## Before a pull request

- Explain the user-visible change and how to reproduce it. Include a regression test and the commands you ran. Distinguish live verification from fixtures.
- Update [the tool reference](docs/board.md) and examples when a command, flag or input changes. Keep the normal path usable without Gemini. Preserve the one-attempt debate opt-in.
- Add schema changes as forward migrations. Test fresh installation and upgrade on a disposable database. Include recovery steps and checks for denied access.
- Use original or properly licensed examples with clear attribution. Do not contribute private board rosters, model logs, credentials or personal paths.
- Follow [private security reporting](SECURITY.md) for sensitive issues.

Submitting a change does not deploy it. Maintainers review releases separately.
