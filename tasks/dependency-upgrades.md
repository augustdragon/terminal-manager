# Dependabot Major Version Upgrades — Test Plan

Open PRs from 2026-04-05. All are major version bumps except where noted.

---

## PR #3 — Zod 3.24 → 4.3 ⚠️ HIGH RISK

Zod v4 is a significant rewrite. This project uses Zod heavily in `packages/shared/src/types/` for all API validation.

**What could break:**
- `.nullable().optional()` — used on every UpdateSchema field; v4 changed how this combo works (may need `.nullish()`)
- `.default()` — used in AppSettingsSchema and AppConfigSchema; behavior shifted in v4
- `result.error.issues` — error object structure may differ; API returns this to clients
- `.omit()` / `.partial()` / `.extend()` — used for Create/Update schema derivation

**Test steps:**
1. `npm run build` — do all three packages compile cleanly?
2. Start server, create a profile via UI — does validation pass?
3. Edit a profile, clear an optional field (e.g., background image) — does nullable handling work?
4. Submit invalid data (empty name) — does the 400 error response have the expected `details` shape?
5. Create and edit a group — same validation flow
6. Import profiles from WT — does the config schema parse correctly?
7. Export/import config — does the full AppConfigSchema round-trip?

**Files to watch:** `packages/shared/src/types/profile.ts`, `group.ts`, `config.ts`

---

## PR #2 — Tailwind CSS 3.4 → 4.2 ⚠️ MEDIUM-HIGH RISK

Tailwind v4 replaces `tailwind.config.js` with a CSS-first configuration system.

**What could break:**
- `@tailwind base/components/utilities` directives — replaced by `@import "tailwindcss"` in v4
- `tailwind.config.js` — entire file may be ignored; config moves into CSS
- Custom `surface` color scale — needs migration to CSS custom properties
- `postcss.config.js` — PostCSS plugin setup changes in v4

**Test steps:**
1. `npm run build` — does Vite/PostCSS process Tailwind without errors?
2. Open dashboard — do all colors render correctly (especially custom `surface-*` palette)?
3. Check profile editor — form inputs, buttons, hover states, focus rings
4. Check group editor — pane layout, split controls, color picker
5. Responsive behavior — resize browser, verify layout adapts
6. Compare a screenshot of the dashboard before/after upgrade

**Files to watch:** `packages/client/tailwind.config.js`, `postcss.config.js`, `src/styles/globals.css`

**Migration guide:** Tailwind v4 has an official upgrade tool (`npx @tailwindcss/upgrade`) — run it first.

---

## PR #9 — Vite 6.4 → 8.0 + PR #5 — @vitejs/plugin-react 4.3 → 6.0 (upgrade together)

Two major Vite versions in one jump. Plugin must match the Vite major.

**What could break:**
- `vite.config.ts` — config API changes, proxy syntax, plugin format
- Dev server HMR / Fast Refresh
- Build output format or hashing

**Test steps:**
1. `npm run build` — does client build succeed?
2. `npm run dev` — does Vite dev server start? Does HMR work (edit a component, see live update)?
3. API proxy — does `/api/health` proxy correctly from :5173 to :3099?
4. `npm start` (production mode) — does the built client serve correctly from Express?
5. Check browser console for any new warnings

**Files to watch:** `packages/client/vite.config.ts`

---

## PR #8 — express-rate-limit 7.5 → 8.3 — MEDIUM RISK

**What could break:**
- Constructor options — `standardHeaders` / `legacyHeaders` may be renamed or removed
- Default store implementation

**Test steps:**
1. `npm run build` — does server compile?
2. Start server, hit `/api/health` rapidly — do rate limit headers appear in response?
3. Exceed 120 requests in 60s — does it return 429?

**Files to watch:** `packages/server/src/middleware/rate-limit.ts`

---

## PR #6 — TypeScript 5.7 → 6.0 — MEDIUM RISK

**What could break:**
- Stricter type checking may surface new errors
- `NodeNext` module resolution behavior changes
- Composite project references

**Test steps:**
1. `npm run build` — do all three packages compile with zero errors?
2. Check for new warnings in build output
3. Run `npm run dev` — does tsx watch mode still work?

**Files to watch:** `tsconfig.base.json`, all package `tsconfig.json` files

---

## PR #7 — @types/node 22 → 25 — LOW RISK

Types-only package. Only uses stable APIs (`fs`, `path`, `child_process`, `url`).

**Test steps:**
1. `npm run build` — does server compile cleanly?
2. Spot-check: `NodeJS.ErrnoException` type still exists?

---

## PR #1 — Pino 9.6 → 10.3 — LOW-MEDIUM RISK

**What could break:**
- Transport config format (`target: 'pino-pretty'`)
- `pino-pretty` compatibility — may need its own upgrade
- Logger method signatures

**Test steps:**
1. `npm run build` — does server compile?
2. Start server — do logs print with color formatting (pino-pretty working)?
3. Trigger an error (e.g., invalid API request) — does structured error logging work?

**Files to watch:** `packages/server/src/index.ts` (logger setup), `packages/server/package.json` (pino-pretty version)

---

## Recommended Upgrade Order

Upgrade and test one at a time, in order of isolation (least coupling first):

1. **@types/node** (#7) — types only, lowest risk
2. **Pino** (#1) — server only, isolated
3. **express-rate-limit** (#8) — server only, isolated
4. **TypeScript** (#6) — affects all packages but no runtime behavior
5. **Vite + plugin-react** (#9 + #5) — upgrade together, client only
6. **Tailwind** (#2) — client only, but needs migration tool
7. **Zod** (#3) — shared package, affects server validation + client types; do last
