# Development Guide - Game Universe

## Bun Runtime Configuration

The project requires **Bun 1.5.x**. The range lives in `.bun-version` (read by
`oven-sh/setup-bun` in CI and by `scripts/check-bun-version.ts`) and
`vercel.json` (`bunx bun@1.5.x`). A `preinstall` script
(`scripts/check-bun-version.ts`) stops `bun install` when the running Bun does
not satisfy `.bun-version`. To upgrade locally: `bun upgrade`. To move to
another minor, update those two files together.

`package.json` `engines` only pins the Node.js major (`26.x`) used by Vercel
Functions. Keep `bun` out of `engines`: Vercel warns when both are set and an
open range such as `>=26` would follow every new Node major.

This project is optimized for **Bun** runtime to provide superior development
performance:

### Performance Benefits

- **10-25x faster** package installation compared to npm/yarn
- **Ultra-fast** Next.js development server startup
- **Native TypeScript** transpilation without additional configuration
- **Integrated test runner** compatible with Jest ecosystem
- **Built-in bundler** for optimized builds

## Development Scripts

All scripts are optimized to use Bun runtime:

```bash
# Development
bun run dev          # Start Next.js dev server with Bun
bun run build        # Build for production with Bun
bun run start        # Start production server with Bun

# Code Quality
bun run lint         # Run Bun's built-in linter (bun lint)
bun run lint:fix     # Fix lint issues automatically
bun run format       # Format code with bun fmt
bun run format:check # Check code formatting
bun run type-check   # Run bun check (Bun's native TypeScript type checker)

# Testing
bun run test         # Run tests with Bun test runner
bun run test:watch   # Run tests in watch mode
bun run test:run     # Run tests once (for CI)
bun run test:coverage # Run tests with coverage report

# Utilities
bun run clean        # Clean build artifacts
bun run check-all    # Run all quality checks (Windows)
bun run check-all:unix # Run all quality checks (Unix/Linux/macOS)
```

### Dev server: "Failed to load external module <pkg>-<hash>"

Under `bun --bun next dev`, Turbopack links server externals (`resend`,
`postcss` via `sanitize-html`…) under hashed names in `.next/dev/node_modules`
after the server has started. Bun caches that directory, so the new links stay
invisible and the routes using them return 500 (vercel/next.js#86866).

`bun run dev` first runs `scripts/dev/link-turbopack-externals.ts`, which
mirrors those links into `.next/node_modules`, where Bun finds them. On a fresh
`.next` (new worktree, `bun run clean`), restart the dev server once after the
first compilation.

## Configuration Files

### bunfig.toml

Bun's main configuration file optimized for:

- Fast package installation with caching
- Development server optimizations
- Test runner configuration with coverage
- Build optimizations for production
- Formatter options for `bun fmt` (`[fmt]` section)

### Formatter (bun fmt)

`bun fmt` is Bun's built-in formatter (Bun ≥ 1.5). It prints the same output as
Prettier 3, about 40 times faster on this repo. There is no Prettier package or
config file: every option lives in the `[fmt]` section of `bunfig.toml`.

- Same option names as Prettier, with `[[fmt.overrides]]` for JSON and Markdown
- Tailwind CSS class sorting built in (`sortTailwindcss`)
- Skips everything in `.gitignore`, plus `ignorePatterns` (Kiro `tasks.md`)
- `// prettier-ignore` comments still work
- Line endings are LF, enforced by `.gitattributes` (`* text=auto eol=lf`)

```bash
bun run format              # Format the repo
bun run format:check        # Check only (CI)
bun fmt --staged            # Format staged files and stage them again
bun fmt --changed           # Format files that differ from main
bun fmt --doctor            # Show which config bun fmt uses
```

Do not add a `fmt` script to `package.json`: `bun fmt` would run it instead of
the formatter.

### bun.config.ts

TypeScript configuration for Bun covering:

- Test setup with DOM environment
- Build configuration for browser target
- Development server with hot reload
- Coverage reporting and thresholds

### Linter (`[lint]` in bunfig.toml)

`bun lint` is Bun's built-in linter; no ESLint package is installed.

- Rules live in `[lint.rules]`: ESLint recommended as errors, plus project rules
  (`eqeqeq`, `prefer-const`, `no-restricted-imports` on `next/image`, etc.)
- Bun's own defaults (typescript-eslint recommended, React hooks, `bun:test`)
  are turned off to keep the historical rule set
- `[[lint.overrides]]` relaxes rules for tests, `scripts/` and `app-image.tsx`
- `// eslint-disable-*` comments keep working
- `bun lint --print-config <file>` shows the rules applied to a file
- `bun lint --staged` lints only staged files (pre-commit)

## Code Quality Workflow

Since we keep things simple without Git hooks, here's the recommended workflow:

### Before Committing

Run the comprehensive check script:

```bash
# Windows
bun run check-all

# Unix/Linux/macOS
bun run check-all:unix
```

This will run:

1. **bun lint** - Code quality and consistency checks
2. **bun fmt** - Code formatting verification
3. **TypeScript** - Type safety validation
4. **Tests** - All test suites with coverage

### Manual Quality Checks

```bash
# Fix linting issues
bun run lint:fix

# Format all files
bun run format

# Check types
bun run type-check

# Run tests
bun run test:run
```

## IDE Integration

No editor configuration is committed. `bun lint` has no language server yet, so
lint feedback comes from `bun run lint`, and formatting from `bun run format`
(no Prettier extension).

## Testing Strategy

### Bun Test Runner

- **Native speed** - No additional transpilation needed
- **Jest compatibility** - Familiar API and matchers
- **Coverage reporting** - Built-in coverage with multiple formats
- **Property-based testing** - Ready for fast-check integration

### Test Configuration

- DOM environment setup with JSDOM
- React Testing Library integration
- Mock router for Next.js components
- Global test utilities and matchers

## Performance Optimizations

### Development

- Bun's native bundler for faster builds
- Hot module replacement optimized for React
- Intelligent file watching with ignore patterns
- Parallel test execution

### Production

- Tree shaking enabled
- Code splitting with dynamic imports
- Source maps for debugging
- Minification with size optimization

## Troubleshooting

### Common Issues

1. **Port conflicts**: Dev server automatically finds available ports
2. **Cache issues**: Use `bun run clean` to clear build artifacts
3. **Type errors**: Run `bun run type-check` for detailed diagnostics
4. **Lint errors**: Use `bun run lint:fix` for automatic fixes

### Performance Tips

1. Use `bun install` instead of `npm install` for faster dependency management
2. Leverage Bun's built-in test runner instead of Jest for better performance
3. Use the integrated bundler for custom build scripts
4. Enable Bun's cache for consistent performance across team members

## CI/CD Integration

For continuous integration, use these commands:

```bash
bun install --frozen-lockfile  # Install exact dependencies
bun run check-all:unix        # Run all checks (Linux/macOS)
bun run build                 # Build for production
```

The project is optimized for deployment on Vercel with Bun runtime support.

## Game Pricing System Documentation

The project includes a comprehensive game pricing system with detailed
documentation:

### Core Documentation

- **[PRICING_SYSTEM.md](./PRICING_SYSTEM.md)** - Technical overview of the
  pricing architecture
- **[PRICING_API_EXAMPLES.md](./PRICING_API_EXAMPLES.md)** - Developer usage
  examples and React components
- **[PRICING_MIGRATION_GUIDE.md](./PRICING_MIGRATION_GUIDE.md)** - Complete
  migration guide from old to new system
- **[DATABASE_FUNCTIONS_REFERENCE.md](./DATABASE_FUNCTIONS_REFERENCE.md)** -
  Complete reference of all database functions

### Key Features

- **Multi-store support** - Compare prices across Steam, Epic Games, PlayStation
  Store, etc.
- **Platform flexibility** - Support for PC, PlayStation, Xbox, Nintendo Switch
- **Performance optimized** - Indexed queries and efficient database functions
- **Type-safe API** - Full TypeScript integration with generated types
- **Property-based testing** - Comprehensive test coverage with correctness
  properties

### Quick Start with Pricing API

```typescript
import { supabase } from "@/lib/supabase";
import type { GamePriceResponse } from "@/lib/pricing-types";

// Get all prices for a game
const { data: prices } = await supabase.rpc("get_game_prices", {
  game_uuid: gameId,
});

// Get the best price
const { data: bestPrice } = await supabase.rpc("get_best_price", {
  game_uuid: gameId,
});

// Compare prices with statistics
const { data: comparison } = await supabase.rpc("compare_game_prices", {
  game_uuid: gameId,
});
```

## Editorial Design System (refonte)

Les pages publiques utilisent la **direction artistique éditoriale** (dark, typo
display Tomorrow, accent dynamique) introduite par la refonte
`design/editorial-refonte`. L'admin (`/admin/*`) conserve son `AdminLayout`
glassmorphism.

### Layout

- **`EditorialShell`** (`src/components/layout/editorial/EditorialShell.tsx`) —
  wrapper de référence pour toute page publique : assemble `EditorialLayout`
  (rail 56px + sub-sidebar + mega-menu + recherche full-page). Les `page.tsx`
  publics enveloppent leur contenu dans `<EditorialShell>`.
- **`EditorialLayout`** — shell bas niveau (header sticky, rail, sub-sidebar,
  hamburger mobile). Fournit le fond sombre éditorial.

### Conventions

- **Tailwind inline** par défaut (pas de classes `.editorial-*` dans des modules
  CSS pour le simple layout/couleur). Réutilisation via composants React
  partagés (`KickerLabel`, `GameCard`…) et tokens `@theme`.
- Tokens : surfaces `bg-editorial-2` / `bg-editorial-3`, bordures
  `border-editorial-line`, texte secondaire `text-editorial-muted`, accent
  dynamique `text-editorial-accent` / `bg-editorial-accent/15`. Titres en
  `font-display` + `text-[clamp(...)]`.
- **Skeletons** sombres dès le premier paint (jamais de surface claire qui
  bascule). Override scopé `.editorial-layout-main` pour neutraliser les
  skeletons partagés (`GridSkeleton`, `EntitySkeleton`).
- **Glassmorphism retiré** des pages publiques (`backdrop-blur`, `.glass-*`
  dépréciés). Conservé uniquement pour `/admin` et legacy non migré.
- Espaces transitoires `.editorial-esport` / `.editorial-coaching`
  (`src/app/styles/editorial/*.css`) : couches de neutralisation legacy
  conservées comme filet de sécurité.

### Références

- Plan :
  [`docs/design/editorial-refonte-plan.md`](../design/editorial-refonte-plan.md)
- Composants :
  [`docs/design/editorial-components.md`](../design/editorial-components.md)
- Steering : `.kiro/steering/styles-organization.md`, `design-glassmorphism.md`

## Development Best Practices

### Code Quality

- Run `bun run check-all` before pushing changes
- Use `bun run lint:fix` to automatically fix common issues
- Format code with `bun run format` for consistency
- Ensure type safety with `bun run type-check`

### Testing

- Write tests for new features and bug fixes
- Use property-based testing for complex logic
- Maintain good test coverage (aim for >80%)
- Run tests frequently during development

### Performance

- Leverage Bun's speed for all development tasks
- Use the built-in bundler for custom scripts
- Monitor bundle size and optimize imports
- Profile performance with Bun's built-in tools
