# Repository Map

pantau is a password-protected Next.js dashboard that watches ping! and nokosly in real time: margins, orders, top-ups, user balances, salary payoff, cash reconciliation (pencocokan kas) and partner profit sharing. This file maps the code and defines the UI copy rules, the Git and PR policy and the validation policy.

> **Git gate, mandatory for every agent:** before any Git operation, read [Git and PRs](#git-and-prs). Start with `git status`, the current branch and recent history. Never commit or push `main`. Commit messages are checked by the installed `.githooks` hooks; run `pnpm git:hooks` if they are missing. Do not bypass hooks with `--no-verify`.

## Structure

| Path | Contents |
|---|---|
| `app/` | App Router pages (`/`, `orders`, `topups`, `saldo`, `posisi`, `kas`, `investasi`, `atur`, `login`) and `layout.tsx`; `app/kas/actions.ts` and `app/atur/actions.ts` hold the only Server Actions that write |
| `app/api/` | Read-only JSON endpoints, one per page; `app/api/dev/` serves the same shapes from mock data |
| `app/dev/` | Development-only preview of every page on mock data (see [UI review](#ui-review)) |
| `components/<area>/` | Feature UI: `dashboard/` (hub, header, tabs), `orders/`, `topups/`, `balances/` (saldo), `payoff/` (posisi), `kas/` (pencocokan kas), `sharing/` (investasi), `motion/` (animated numbers), `ui/` (primitives) |
| `lib/` | Data and business logic: `db.ts` (ping, nokosly and pantau Postgres clients), `queries.mjs` (read-only aggregates), `cash-check-store.ts` (pantau DB reads and writes), `cash-checks.ts` (kas page loader), `<area>.ts` loaders with `<area>-types.ts`, `mock-*.ts` fixtures, `config.ts` (env-driven thresholds) |
| `scripts/kas-schema.sql` | Idempotent schema of pantau's own database (see [Databases and deployment](#databases-and-deployment)) |
| `lib/session.ts`, `lib/partner-access.ts`, `proxy.ts` | Password sessions, owner/partner roles and route protection |
| `tests/` | Vitest suites (`vitest.config.mts`) |

## Files not to read

- Never open: `pnpm-lock.yaml`, `tsconfig.tsbuildinfo`, `next-env.d.ts`, `node_modules/`, `.next/`.
- `.env*` files hold credentials: check variable names only, never print values.

## Source of truth

pantau is the source of truth for the business position (deficit, cash, salary rule, fees). ping and nokosly are only where the raw flows come from (orders, top-ups, bonuses, user balances, provider balances); they never decide a figure pantau shows.

- **pantau's settings win.** Whatever pantau sets, in `lib/config.ts` (env vars) or in its own database, overrides any setting, default or derived figure in ping or nokosly: salary share, baseline, top-up and cashi fees, fx fallback, thresholds. Do not read a setting from ping's or nokosly's settings tables to replace one pantau has; if the two apps disagree with pantau, pantau stays and the difference is reported, not adopted. Recorded facts on a row (a top-up's actual gateway fee, an order's provider cost and rate, Ping's per-friend deposit accounts) are data, not settings, and keep being read.
- **The latest cash check anchors the deficit.** `getPayoff()` reads the newest row in `cash_checks` (`lib/cash-check-store.ts`): the deficit at that moment is `liabilities − providers_idr − actual` as stored on the row, and only the net margin after `checked_at` comes from ping and nokosly, split by the salary rule. Without a check (or one older than `BASELINE_AT`) it falls back to `BASELINE_DEFICIT` minus the rule payoff. `paid` and `progress` stay measured against the original baseline; `reconciled.correction` is how far the check moved the deficit from the rule alone. Deleting the newest check re-anchors on the one before it.
- **Consequences:** each new check is compared with an estimate already anchored on the previous one, so its difference is what happened since that check. A `lebih` (salary not withdrawn yet) lowers the deficit once saved, so withdraw before checking. If `PANTAU_DATABASE_URL` is set but unreadable, posisi fails loudly instead of silently showing the unreconciled figure.

## Data and access rules

- pantau only reads ping and nokosly. Every query in `lib/queries.mjs` is an aggregate against those two databases; never add writes there, and never send user rows, usernames or provider secrets to the browser. The one place pantau writes is its own database (below).
- Owner sees everything; a partner opens only the paths allowed in `lib/partner-access.ts`, laid out like the owner's with some business figures masked. On posisi the partner sees only the payoff progress (bar, percent, milestones reached, whether it is plus); every rupiah amount there (deficit, paid, cash, salary, margins, the daily payoff rate) and the days left and finish date stay masked. Each of those pages and APIs strips the figures on the server with its `*ForViewer` filter before they leave it; hiding them in the UI alone is not enough. Any new page or API route must be added to that allowlist on purpose, with its own filter, not by accident.
- **Buyers stay anonymous to partners.** The masked account and number on `/orders` and `/topups` (`maskEmail`, `maskPhone`) are still personal data, so `orderFeedForViewer` and `topupFeedForViewer` replace them with `hideIdentity()` (`—`). Never send a partner anything that identifies a buyer, masked or not.
- **New components on partner pages:** decide per figure. If it shows a money figure of the same kind that is already masked for partners (or one that can be worked back to it, e.g. a rate × days, a share × the split rule, a sum ÷ progress), mask it the same way: blank it in the page's `*ForViewer` filter, pass `masked={partner}` (`useIsPartner()`) to `AnimatedNumber`/`RollingNumber`, or render `<Secret />`/`secretText()` (shown as `—`) where a string is built, and cover it in `tests/partner-masking.test.ts`. If it does not involve those figures (counts, dates, statuses, percentages already shown, provider balances), leave it unmasked; do not mask by default.
- Production runs on Vercel from `main`: merging a PR deploys it. Treat every merge as a release.

## Databases and deployment

| Env var | Database | Access |
|---|---|---|
| `PING_DATABASE_URL` | ping! production Postgres on the VPS | read-only user |
| `NOKOSLY_DATABASE_URL` | nokosly production Postgres on the VPS | read-only user |
| `PANTAU_DATABASE_URL` | pantau's own Neon Postgres | read and write |

| Env var | Service | Use |
|---|---|---|
| `PING_SETTINGS_URL`, `PING_SETTINGS_TOKEN` | ping `/api/internal/pantau/settings` (full https URL) | `/atur` reads and writes ping's business settings |
| `NOKOSLY_SETTINGS_URL`, `NOKOSLY_SETTINGS_TOKEN` | nokosly `/api/internal/pantau/settings` | same for nokosly |

- **Settings endpoints (`/atur`):** the ping and nokosly databases stay read-only. The one path that changes anything in those apps is their own settings service endpoint, called only from `app/atur/actions.ts` through `lib/app-settings.ts` (Bearer token plus HMAC-SHA256 of `timestamp.body`, 10 s timeout), owner-only. Each save is validated against the JSON Schema the app reports, written to `setting_changes` as `pending` before the call, then marked `ok` or `gagal`. Tokens are never printed, logged or committed.

- **Where things live:** the app is deployed on the **main Vercel account**. `PANTAU_DATABASE_URL` points to a **separate Neon project on the main account**, not provisioned through the v0/Vercel marketplace Neon integration: the connection string was pasted in by hand as a project env var. Do not request, connect or swap in a marketplace Neon integration for it, and never print or commit the string.
- **What it holds:** only pantau's own records: `cash_checks`, the owner's weekly bank-balance checks for `/kas`, and `setting_changes`, the audit of every settings change `/atur` sends to ping or nokosly. Each row stores the typed bank balance and posisi's cash estimate at that moment (`expected`, `liabilities`, `providers_idr`), so later changes to the estimate never rewrite history. The newest row also anchors posisi's remaining deficit (see [Source of truth](#source-of-truth)).
- **Schema:** `scripts/kas-schema.sql` is idempotent (`create … if not exists`) and already applied. A schema change goes into that file the same way and is applied with `psql "$PANTAU_DATABASE_URL" -f scripts/kas-schema.sql` before code that needs it merges. No ORM.
- **Writes:** only from `app/kas/actions.ts`, each action re-checks that the session is the owner. The cash estimate is recomputed on the server with `getPayoff()` at save time; never trust a figure the browser sends.
- **Access:** `/kas` and `/api/kas` are owner-only: they are not in `lib/partner-access.ts`, and the page, API and actions each check the role themselves. Cash figures are masked for partners on posisi, so kas must stay out of the partner allowlist.

## UI review

Review UI through `/dev` (`/dev/orders`, `/dev/topups`, `/dev/saldo`, `/dev/posisi`, `/dev/kas`, `/dev/investasi`, `/dev/atur`) in development. It renders the real components on `lib/mock-*.ts` data and needs no password or database. Add `?as=partner` to any of them for the partner's masked view (except `/dev/kas`, which is owner-only; its saves stay in memory and never reach the database). `/dev` is disabled outside `NODE_ENV=development` (`lib/dev-preview.ts`). Use the real routes only when the change touches sessions, roles or live queries, and say so.

## UI copy

UI text is Indonesian and renders lowercase. When wording differs between pages, the form used most across the app wins; change the odd one out instead of adding a third variant. Before adding copy, grep for how the same thing is already said.

- **Terms:** `margin` is sale price minus provider cost, the business's earnings (never `profit`); `bersih` means after bonus; `bonus` covers bonus and user-balance adjustments on both apps (explain adjustments in a `#` note, not in the label); `untung` is only a partner's or the manager's share; `hak` is what a deposit owes the partner; `transfer` is written out, never `tf`.
- **Money and signs:** always `formatIDR` (`rp12.345`, no space after `rp`); negatives use the minus sign `−` (U+2212), never a hyphen. Signed changes read `+rp`/`−rp`.
- **Approximations:** `± ` with a space (`± 2,4 hari`, `± rp181.084`, `± 26 des`); never `~` or `≈`. `~$` in the hub menu is a shell prompt, not an approximation.
- **Rates and ratios:** a per-unit rate has no spaces around the slash (`rp1.038/order`, `cicilan/hari`, `$14,87/bln`); a part of a whole is spaced (`rp558.483 / rp8.544.502`, `$0,00 / $7,29`).
- **Time:** time of day uses a dot (`20.00`, `s/d 24.00`, `09.14 WIB`); a running timer or countdown keeps the colon (`04:09`).
- **Breakdowns (ledgers):** every calculation shown on a card adds up on that card. Pick one style per ledger: when every line's direction is fixed, the first line is the base and each later line carries its operator in the label (`+ `, `− `, `× `, `÷ `) with an unsigned value; when a line can flip sign (margins), no line has an operator and every value is signed (`+rp`/`−rp`). The line that sums the lines above it starts with `= ` and is the bold total; a forecast or a figure not derived from the lines above never starts with `=`. One figure per chain: no second percentage or total that disagrees with the one the sum lands on.
- **Notes:** explanatory text under a card starts with `# `; keep it to what the figures cannot say themselves.

## Git and PRs

**Run this checklist before and after every Git task.** Do not rely on memory or assumptions about the current workspace.

1. **Inspect first:** run `git status --short --branch`, `git branch --show-current` and `git log -5 --oneline --decorate`. Read existing changes before editing. Never overwrite, reset, clean, stash-pop over or amend work you did not create.
2. **Branch:** never commit on or push directly to `main`. Create a task branch from `main` first: `feat/<short-name>`, `fix/<short-name>`, `refactor/<short-name>`, `docs/<short-name>` or `chore/<short-name>`; keep the `v0/*` prefix for v0-created branches. Do not rename an existing branch without need.
3. **Commit:** Conventional Commits with a required scope: `type(scope): lowercase summary`, English, under 72 characters, no trailing period. Types: `feat`, `fix`, `refactor`, `style`, `perf`, `test`, `docs`, `build`, `ci`, `chore`, `revert`. Scopes follow the area: `hub`, `orders`, `topups`, `saldo`, `posisi`, `kas`, `bagi-hasil`, `access`, `auth`, `deps`, `repo`. Examples: `feat(hub): add provider health strip`, `fix(bagi-hasil): count refunds once`. The commit hook enforces this; never bypass it.
4. **Stage safely:** stage only task-related files. Before committing, inspect `git diff --cached --check` and `git diff --cached`. No generated files, credentials or unrelated user changes.
5. **Push safely:** verify the branch and upstream before pushing. Never push `main` (the pre-push hook blocks it). Never force-push unless the owner asks; when rewriting a branch, use `--force-with-lease=refs/heads/<branch>:<expected-sha>`.
6. **PR title and body:** the title follows the same format, under 72 characters, named after what the diff does; never a generic v0 title such as "Update application UI". The body is bullets of what changed, then `## Checks` listing only checks that actually ran, with skipped checks and reasons. Use drafts instead of WIP notes. A PR from `v0/*` carries the `v0` label; create no other labels. The `pr-title` workflow (`.github/workflows/pr-title.yml`) fails a PR whose title breaks the format; rename it before merging.
7. **Merge:** only when the owner asks, with Squash and merge (merge commits and rebase merges are off), so each PR lands on `main` as one commit: the PR title plus ` (#<number>)`. Base PRs on `main`; retarget a stacked PR to `main` after its base merges. Never cite `main` hashes in PRs or commits (it gets squashed); cite PR numbers.
8. **Verify remotely:** after a push or PR edit, fetch the remote branch or PR and confirm the head, title, body and labels. If that is not possible, say so; never imply success.

The commit and pre-push hooks are installed by `pnpm install` (`prepare`); install them manually with `pnpm git:hooks`. They are guardrails, not a substitute for reviewing the diff.

## Validation policy

Run fast checks scoped to the change, not everything by default.

- **Required for code changes:** `pnpm typecheck`; `git diff --check` plus a review of the final diff, staged changes included, for accidental or out-of-scope edits. Fix errors you introduce.
- **When the change calls for it:** focused tests (`pnpm exec vitest run tests/<file>.test.ts`) for calculations, access rules or state; `pnpm test` for profit-sharing or payoff math; `pnpm build` for routing, rendering or build config changes.
- **Pre-existing errors:** investigate ones you hit and fix them when safe and focused; no unrelated refactors.
- **Report:** files changed, checks run with results, skipped checks with reasons, remaining issues. Never call a check passed or a fix verified unless it actually ran.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
