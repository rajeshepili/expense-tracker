# Pocketbook

Personal money tracker that runs in the browser. Data stays on your machine — SQLite via SQLocal in OPFS. No login, no sync server.

Try it: **[expense-tracker-amber-two-58.vercel.app](https://expense-tracker-amber-two-58.vercel.app)**

Use Chrome or Edge in a normal tab. Private mode and Safari aren’t great for this yet — the database really does live in “this browser on this URL.” Phone works if you install the PWA in Chrome on Android.

## What’s in there

Overview for the month, a searchable ledger, bills (recurring expenses and income), savings goals, categories, and accounts you can transfer between. You set a monthly budget and currency; backups are a `.sqlite3` file you can export, restore, or merge so phone and laptop can share data without a cloud.

First open is a small setup wizard — or sample data, or pull in a backup.

## Run locally

```bash
pnpm install
pnpm dev
```

[http://localhost:3000](http://localhost:3000)

Production-ish check:

```bash
pnpm build
pnpm preview
```

Node 22+, pnpm. Schema changes: edit `src/db/schema.ts`, `pnpm db:generate`, commit `drizzle/`.

Want onboarding again? Clear site data for localhost.

## Repo notes

Marketing and app are two Vercel projects from one repo (`VITE_SITE_MODE=marketing` vs `app`). See [docs/deploy.md](docs/deploy.md).

Stuck on “Loading…” or weird SQLite after deploy — usually headers / OPFS: [docs/opfs-and-cross-origin-isolation.md](docs/opfs-and-cross-origin-isolation.md). Mobile: [docs/mobile.md](docs/mobile.md).

Built with TanStack Start, React, shadcn, Tailwind, Drizzle + SQLocal. Tests: `pnpm test` and Playwright under `e2e/`.