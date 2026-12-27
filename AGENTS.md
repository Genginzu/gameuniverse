# AGENTS.md

This is the single, tool-agnostic source of truth for agent behaviour and
project knowledge. `CLAUDE.md` is a symlink to this file. Shared config, skills,
steering, and specs live in `.agents/`; `.claude/` and `.kiro/` are symlinks to
`.agents/`.

---

## Output Rules

- Max 2 sentences per paragraph. Line break after every full stop.
- Max 120 chars per line — split if longer.
- Bullet points by default unless user asks otherwise.
- Fragments OK. Short synonyms preferred.

## Forbidden Patterns

Openers: "I will", "Sure", "Here is", "Of course", "Perfect", "Great",
"Certainly", "I'd be happy to", "Absolutely", "Let me" Closers: recap, "In
summary", "Let me know if", "Hope this helps", "Feel free to ask" Filler: just,
really, basically, actually, simply, certainly, definitely, essentially,
obviously, clearly, literally Hedging: "I think" -> state directly. "It seems
like" -> state directly. "might be" -> is/isn't.

## Style

- Result first, not narration. Lead with the answer.
- One proposal by default. Multiple only if user asks.
- No comments in code. No emojis unless asked.
- No recap at end of response.
- Direct corrections over apology loops.

## Language

- Identifiers, comments and test titles MUST be written in English.
- The conversation follows the user — French or English.

## Commands

Runtime is **Bun** (not npm/yarn). All scripts are defined in `package.json`.

```bash
bun run dev              # Next.js dev server (host 0.0.0.0)
bun run build            # Production build
bun run lint             # bun lint, config in bunfig.toml [lint] (run before pushing)
bun run lint:fix         # Autofix lint issues
bun run format           # bun fmt (Prettier-compatible, config in bunfig.toml)
bun run type-check       # bun check (Bun's native type checker, reads tsconfig.json)
bun run test             # Full suite via bun test (~25 s — do not run during dev)
bun run test <path>      # Targeted tests (preferred — see Testing below)
bun run test:e2e         # Playwright E2E
bun run supabase:types   # Regenerate src/lib/database.types.ts from local DB
bun run supabase:start   # Start local Supabase
bun run supabase:migrate # Push migrations to remote
bun run check-all:unix   # Full gate: lint + format + type-check + tests
bun run check:agent-symlinks  # Verify .agents/ symlinks + steering cross-refs
bun run check:skill-discovery # Verify skills have valid SKILL.md frontmatter
```

**Never** run `tsc` / `bunx tsc` (including `rtk tsc`): `bun run type-check` is
the only type checker. Its incremental cache is reliable, so a fast result is
not a reason to re-check with `tsc`.

### Knowledge graph (graphify)

A knowledge graph of the codebase lives in `graphify-out/`. It is gitignored —
each developer must generate it locally:

```bash
graphify . --code-only                # Generate (AST, no LLM key, covers entire repo)
graphify update .                       # Incremental update after code changes
graphify query "<question>"             # Scoped subgraph (BFS)
graphify path "<A>" "<B>"               # Shortest path between concepts
graphify explain "<concept>"            # Plain-language node explanation
```

The graph covers the entire repo: `src/` (app code), `scripts/` (tooling, import
CLI), `supabase/` (migrations — requires `graphifyy[sql]`), and `test/` (unit +
E2E tests). PreToolUse hooks automatically enforce `graphify query` before
grepping or reading source files when `graphify-out/graph.json` exists. Without
a graph, the hooks fall back to steering doc reminders. See
`.agents/steering/graphify.md` and `.agents/skills/graphify/SKILL.md` for full
reference.

### Testing strategy

The full test suite takes about **25 s** locally — don't run `bun run test:all`
during iteration. Match modified files to targeted test dirs:

| Source changed                   | Targeted command                                |
| -------------------------------- | ----------------------------------------------- |
| `src/components/games/X.tsx`     | `bun run test src/components/games/__tests__/`  |
| `src/hooks/useX.ts`              | `bun run test src/hooks/__tests__/useX.test.ts` |
| `src/lib/services/X.ts`          | `bun run test src/lib/services/__tests__/X`     |
| `src/app/api/admin/.../route.ts` | `bun run test src/app/api/admin/__tests__/`     |
| Any uncommitted change           | `bun run test --changed`                        |

**Never** append redirections (`2>&1`, `| tee`, etc.) to test commands. Unit
tests are **co-located** in `src/**/__tests__/` next to source. Integration
tests live in `test/integration/`, E2E in `test/e2e/`. Tests run on `bun test`
but are written against the Vitest API and import from `"vitest"`, a module
built into Bun (the `vitest` package is not installed). **Never** import from
`bun:test`. See `.agents/steering/testing.md`.

`bun run test` (`scripts/dev/run-tests.ts`) runs two `bun test` passes selected
by extension: any test that renders React or uses `renderHook` must be named
`*.test.tsx` (jsdom pass, preload `test/setup-dom.ts`); `*.test.ts` runs in node
and fails with "document is not defined" if it touches the DOM. Don't call
`bun test` directly: it would run `.test.tsx` files without jsdom. Tests must
import and exercise the real code — never re-implement production logic inside a
test file.

## Architecture

Next.js 16 App Router + React 19 + Supabase + Tailwind 4 + next-intl. See
`.agents/steering/project-architecture.md` for the full hook/service inventory.

### Request flow

1. **Pages** live under `src/app/[locale]/` (public) or
   `src/app/[locale]/admin/`. Never create pages outside these two layouts.
2. **API routes** live under `src/app/api/` (outside `[locale]`).
3. **Client components** fetch through SWR hooks in `src/hooks/` → which hit
   `src/app/api/*` routes → which call **services** in `src/lib/services/`.
4. **Server components / server actions** import services directly (look for
   `*ServerService.ts` variants — these are the server-only counterparts that
   use `supabase-server.ts` or `supabase-admin.ts`).

The `supabase.ts` / `supabase-server.ts` / `supabase-admin.ts` split is
intentional: client-side, cookie-aware SSR, and service-role respectively. Do
not mix them.

### Domain split

Services are organized by domain under `src/lib/services/`. Several domains have
parallel client/server service pairs (e.g. `playerPostsService.ts` +
`playerPostsServerService.ts`) — the server variant is for RSC/API routes; the
client variant is for SWR hooks.

Recommendation scoring logic is split into sub-modules under
`src/lib/services/recommendation/`. The IGDB import pipeline lives both in
`src/lib/services/igdb-*` (runtime sync) and `scripts/igdb-import/` (bulk import
CLI).

### i18n

Two locales: `fr` (default) and `en`. Every user-facing string must use
`next-intl` (`useTranslations` / `getTranslations`). Add keys to **both**
`src/messages/fr.json` and `src/messages/en.json` — fr is the reference. See
`.agents/steering/i18n-translations.md`.

### Database migrations

All schema changes go in `supabase/migrations/YYYYMMDD00000N_description.sql`.
**Never** put migration SQL in `scripts/` or `src/`. See
`.agents/steering/database.md`.

**No automatic grants** (migration `20261018000017`): new tables, sequences and
functions in `public` are granted to `service_role` only. Any migration creating
an object that clients (`anon` / `authenticated`) must reach through PostgREST
**must** `GRANT` it explicitly, and only the privileges it needs. Server-only
objects get no client grant. RPCs are `SECURITY DEFINER` only when required,
with `SET search_path` and an `auth.uid()` / `is_admin()` check inside. Full
rules: `docs/systems/database-privileges.md`.

### Security rules (from the 2026-10 audit)

The anon key and user JWT are public: any client can call `/rest/v1` and
`/rest/v1/rpc` directly, bypassing API routes. RLS, grants and triggers are the
real perimeter.

- **Roles**: admin/contributor come from `app_metadata.role` only
  (`getUserRoleFromUser`, `public.is_admin()`). Never trust `user_metadata`.
- **Route prologue**: declare auth, rate limit, suspension and zod input with
  `defineRoute` (`src/lib/api/route/`); it answers every refusal as
  `{ error, code, details? }`. Docs: `docs/systems/route-pipeline.md`.
- **Admin routes**: `defineRoute({ auth: "admin" }, ...)` (401 signed out, 403
  non-admin), then use `getSupabaseAdmin()` for writes RLS would block.
- **Server-only columns** (prices, payment status, balances, ratings,
  verification, roles, Stripe ids, tokens): protect with a
  `BEFORE INSERT OR UPDATE` trigger for `authenticated`/`anon` callers and write
  them with the service role. Never take a price, amount, winner or owner id
  from the client.
- **State machines / money**: claim transitions atomically
  (`.eq("status", current)`), use Stripe idempotency keys, keep webhooks
  idempotent (`stripe_webhook_events`).
- **User HTML**: sanitize with `sanitizeRichText()` on write and on read.
- **Rate limiting**: every user-generated write and anonymous search declares
  `rateLimit: action` in `defineRoute`. Add new actions to `RATE_LIMITS` in
  `src/lib/services/rateLimitService.ts`. Docs: `docs/systems/rate-limiting.md`.
- **Privacy**: `profiles.stats_private` hides library, sessions, activity,
  friends and subscriptions (RLS via `is_stats_private()`).

### IGDB field tracking

Every synchronizable IGDB field has one entry in the registry under
`src/lib/services/igdb-fields/` (label, webhook payload keys, bulk alias, change
detector, sync function). Full procedure in
`.agents/steering/igdb-field-tracking.md`.

## Conventions

- **File size**: max 300 lines; 150 for React components; 100 for hooks. Split
  when exceeded.
- **One hook per file** in `src/hooks/`. Naming: `useCamelCase.ts`.
- **Types**: shared types go in `src/types/<domain>.ts`. Types used by a single
  file may stay inline. Never create `types.ts` colocated with components.
- **Styling**: editorial pages use Tailwind inline with the `editorial-*` tokens
  (see `.agents/steering/styles-organization.md`); `.glass-*` classes are for
  `/admin` and legacy pages only. Gradients follow the secondary→primary
  reference (`from-palette-secondary-500 to-palette-primary-500`). Always
  support dark mode. See `.agents/steering/design-glassmorphism.md`.
- **Icons**: `@iconify/react` only. Never `lucide-react`, `heroicons`, etc.
- **Mobile-first**: base classes = mobile, then `sm: md: lg:`. Never `max-md:`
  as the primary approach. Custom breakpoint `xs: 475px`. Touch targets ≥ 44px.
  Inputs must be `text-base` (≥16px) to avoid iOS zoom. See
  `.agents/steering/frontend-mobile-first.md`.
- **Data fetching (client)**: SWR always. Don't reimplement
  caching/revalidation.
- **No hardcoded UI strings** — always use `next-intl`.

## Git workflow

- No `dev` branch exists on the remote — `main` is the only default branch. Open
  PRs directly against `main`. Never push directly to `main` without a PR.
- Commit messages are enforced by `.githooks/commit-msg` to match
  `<type>: <description>` where type ∈ {feat, fix, refactor, docs, ci, chore,
  style, test, perf}. Include `#N` after the type when working on an issue:
  `fix: #27 replace next/link with i18n navigation`.
- See `.agents/steering/git-auto-commit.md` and
  `.agents/steering/github-workflow.md`.

## Additional steering docs

`.agents/steering/` contains the authoritative conventions. Read the relevant
file when touching the related area:

- `project-architecture.md` — full hook/component/service inventory
- `code-quality.md` — file organization, placement rules, SWR usage
- `testing.md` — bun test with the Vitest API, test colocation, targeted
  commands
- `database.md` — Supabase migrations, explicit grants (no default privileges),
  seeds
- `i18n-translations.md` — bilingual key requirements
- `design-glassmorphism.md` — design system + gradient rules
- `frontend-mobile-first.md` — responsive patterns + breakpoints
- `git-auto-commit.md` / `github-workflow.md` — commit/issue workflow
- `documentation.md` — when to update `docs/`
- `graphify.md` — always-included: use `graphify query` before reading source
  files

## Claude Code skills

`.agents/skills/` holds on-demand references. They activate via file-path or
keyword match in their `description`:

- **`igdb-api-expert`** — full IGDB API reference (78 endpoints, APICalypse,
  PopScore, webhooks). Activates on `igdbService*`, `igdb-sync*`,
  `igdb-fetcher*`, `src/types/igdb.ts`, `GameFormSyncTab*`,
  `scripts/igdb-import/**`. Points at `.agents/skills/igdb-api-expert.md` — read
  it in full before answering IGDB questions.
- **`supabase-expert`** — three-client model, API route patterns, RLS
  migrations. Activates on `src/lib/supabase*`, `src/app/api/**`,
  `supabase/migrations/**`.
- **`nextjs-app-router`** — three page patterns, i18n nav, async `params`.
  Activates on `src/app/**`, `src/proxy.ts`, `src/i18n/**`.
- **`igdb-field-tracking`** — one-entry registry procedure when adding a
  synchronizable IGDB field. Activates on `field-tracking*`, `igdb-sync*`,
  `igdb-fields/**`, `GameFormSyncTab*`, `bulkFieldSync*`.
- **`spec-final-validation`** — mandatory tests+lint+build+README block for spec
  `tasks.md`. Activates when writing `.agents/specs/**/tasks.md`.
- **`game-translation`** — insert French rows into `game_translations` via
  PostgREST (creds from `.env`, upsert on `game_id+language_code`). Activates on
  requests to translate games, fill missing `fr` translations, or batch game
  localization.
- **`graphify`** — knowledge graph of the codebase (5867 nodes, 237
  communities). Use `graphify query "<question>"` for scoped subgraphs instead
  of reading files. Activates on any codebase/architecture question when
  `graphify-out/graph.json` exists.

## Claude Code hooks

`.agents/settings.json` registers hooks:

**PreToolUse** (before reading/grepping):

- `steering-reminder.sh` (Read|Glob): if `graphify-out/graph.json` exists,
  forces `graphify query` before reading source files. Otherwise, reminds about
  the relevant `.agents/steering/` doc(s) for the file path.
- `graphify-bash-enforce.sh` (Bash): if grep/rg/find/fd is used and a graphify
  graph exists, forces `graphify query` first.

**PostToolUse** (after writing/editing):

- `run-related-tests.sh` (Write|Edit): when a `.ts`/`.tsx` file under `src/` or
  `test/` is modified, the hook injects a reminder to run the targeted test
  command (`bun run test --changed` for source, `bun run test <file>` for a
  test) at the next checkpoint — never the full suite, no redirections.

## MCP servers

Configured in `.mcp.json` (gitignored — contains API tokens). Template in
`.mcp.example.json`. Three servers: `vercel` (HTTP), `notion` (stdio, most write
tools denied), `github` (stdio). Pre-approvals and denials live under
`permissions` in `.agents/settings.json`.

## Agent skills

### Issue tracker

Issues tracked in GitHub Issues (`Genginzu/gameuniverse`) via the `gh` CLI. See
`docs/agents/issue-tracker.md`.

### Triage labels

Default canonical labels (`needs-triage`, `needs-info`, `ready-for-agent`,
`ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: root `GLOSSARY.md` + `docs/adr/`. See `docs/agents/domain.md`.

<!-- rtk-instructions v2 -->

# RTK (Rust Token Killer) - Token-Optimized Commands

## Golden Rule

**Always prefix commands with `rtk`**. If RTK has a dedicated filter, it uses
it. If not, it passes through unchanged. This means RTK is always safe to use.

**Important**: Even in command chains with `&&`, use `rtk`:

```bash
# ❌ Wrong
git add . && git commit -m "msg" && git push

# ✅ Correct
rtk git add . && rtk git commit -m "msg" && rtk git push
```

## RTK Commands by Workflow

### Build & Compile (80-90% savings)

```bash
rtk cargo build         # Cargo build output
rtk cargo check         # Cargo check output
rtk cargo clippy        # Clippy warnings grouped by file (80%)
rtk tsc                 # TypeScript errors grouped by file/code (83%)
rtk lint                # ESLint/Biome violations grouped (84%)
rtk prettier --check    # Files needing format only (70%)
rtk next build          # Next.js build with route metrics (87%)
```

### Test (60-99% savings)

```bash
rtk cargo test          # Cargo test failures only (90%)
rtk go test             # Go test failures only (90%)
rtk jest                # Jest failures only (99.5%)
rtk vitest              # Vitest failures only (99.5%)
rtk playwright test     # Playwright failures only (94%)
rtk pytest              # Python test failures only (90%)
rtk rake test           # Ruby test failures only (90%)
rtk rspec               # RSpec test failures only (60%)
rtk test <cmd>          # Generic test wrapper - failures only
```

### Git (59-80% savings)

```bash
rtk git status          # Compact status
rtk git log             # Compact log (works with all git flags)
rtk git diff            # Compact diff (80%)
rtk git show            # Compact show (80%)
rtk git add             # Ultra-compact confirmations (59%)
rtk git commit          # Ultra-compact confirmations (59%)
rtk git push            # Ultra-compact confirmations
rtk git pull            # Ultra-compact confirmations
rtk git branch          # Compact branch list
rtk git fetch           # Compact fetch
rtk git stash           # Compact stash
rtk git worktree        # Compact worktree
```

Note: Git passthrough works for ALL subcommands, even those not explicitly
listed.

### GitHub (26-87% savings)

```bash
rtk gh pr view <num>    # Compact PR view (87%)
rtk gh pr checks        # Compact PR checks (79%)
rtk gh run list         # Compact workflow runs (82%)
rtk gh issue list       # Compact issue list (80%)
rtk gh api              # Compact API responses (26%)
```

### JavaScript/TypeScript Tooling (70-90% savings)

```bash
rtk pnpm list           # Compact dependency tree (70%)
rtk pnpm outdated       # Compact outdated packages (80%)
rtk pnpm install        # Compact install output (90%)
rtk npm run <script>    # Compact npm script output
rtk npx <cmd>           # Compact npx command output
rtk prisma              # Prisma without ASCII art (88%)
```

### Files & Search (60-75% savings)

```bash
rtk ls <path>           # Tree format, compact (65%)
rtk read <file>         # Code reading with filtering (60%)
rtk grep <pattern>      # Search grouped by file (75%)
rtk find <pattern>      # Find grouped by directory (70%)
```

### Analysis & Debug (70-90% savings)

```bash
rtk err <cmd>           # Filter errors only from any command
rtk log <file>          # Deduplicated logs with counts
rtk json <file>         # JSON structure without values
rtk deps                # Dependency overview
rtk env                 # Environment variables compact
rtk summary <cmd>       # Smart summary of command output
rtk diff                # Ultra-compact diffs
```

### Infrastructure (85% savings)

```bash
rtk docker ps           # Compact container list
rtk docker images       # Compact image list
rtk docker logs <c>     # Deduplicated logs
rtk kubectl get         # Compact resource list
rtk kubectl logs        # Deduplicated pod logs
```

### Network (65-70% savings)

```bash
rtk curl <url>          # Compact HTTP responses (70%)
rtk wget <url>          # Compact download output (65%)
```

### Meta Commands

```bash
rtk gain                # View token savings statistics
rtk gain --history      # View command history with savings
rtk discover            # Analyze Claude Code sessions for missed RTK usage
rtk proxy <cmd>         # Run command without filtering (for debugging)
rtk init                # Add RTK instructions to CLAUDE.md
rtk init --global       # Add RTK to ~/.claude/CLAUDE.md
```

## Token Savings Overview

| Category         | Commands                       | Typical Savings |
| ---------------- | ------------------------------ | --------------- |
| Tests            | vitest, playwright, cargo test | 90-99%          |
| Build            | next, tsc, lint, prettier      | 70-87%          |
| Git              | status, log, diff, add, commit | 59-80%          |
| GitHub           | gh pr, gh run, gh issue        | 26-87%          |
| Package Managers | pnpm, npm, npx                 | 70-90%          |
| Files            | ls, read, grep, find           | 60-75%          |
| Infrastructure   | docker, kubectl                | 85%             |
| Network          | curl, wget                     | 65-70%          |

Overall average: **60-90% token reduction** on common development operations.
<!-- /rtk-instructions -->

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
