## Completed — v0.1 (2026-03-24)

### Phase 1: Skeleton + Import
- [x] TypeScript monorepo (shared types, Express server, React + Vite client)
- [x] Config store with atomic JSON persistence, auto-detect WT settings path
- [x] Import profiles from Windows Terminal settings.json
- [x] Health endpoint, structured logging, rate limiting, error handling

### Phase 2: Profile CRUD + Dashboard
- [x] Profile editor with all WT visual properties (color scheme, tab color, font, opacity, acrylic, background image)
- [x] 9 built-in WT color schemes served from API
- [x] Shell picker dropdown (auto-detected + common shells)
- [x] Live terminal preview in profile editor
- [x] Startup command per profile (auto-detects shell type, bakes into WT commandline)
- [x] Native Windows browse dialogs for directory, icon, and background image fields
- [x] Color picker (react-colorful) for tab color and group color

### Phase 3: Launch
- [x] Auto-sync profiles to WT settings.json on save and launch
- [x] Backup WT settings before sync (keeps last 5)
- [x] One-click launch from dashboard
- [x] Synced profiles appear natively in WT dropdown

### Phase 4: Session Groups
- [x] Group editor with tab/pane layout builder
- [x] Profile selector per pane, split direction controls (H/V)
- [x] Live wt.exe command preview
- [x] Multi-tab workspace launch with one click
- [x] First-tab title workaround (WT CLI limitation)

### Phase 5: Sync + Polish
- [x] Dashboard: search/filter, grid/list view toggle, compact cards, launch toasts
- [x] Sync status endpoint with drift detection
- [x] Settings page with Import, Push, and Export/Import config sections
- [x] Profile and group clone
- [x] Drag-to-reorder with @dnd-kit
- [x] Config export/import (portable JSON file)

---

## Code Review Fixes (pre-release)

See [code-review-findings.md](code-review-findings.md) for full details.

### Critical — fix before public release
- [x] #1 Bind server to 127.0.0.1, add Origin/CSRF validation for mutating routes
- [x] #2 Remove `shell: true` from wt-launcher, use argument array for wt.exe
- [x] #3 Config init: only create on ENOENT, fail on corrupt/unreadable, backup `.corrupt`
- [x] #4 Config import: remap profile IDs in group pane references

### Medium — fix in v0.2
- [ ] #5 Replace execSync in browse routes with async child-process
- [ ] #6 Reorder: merge filtered reorder into full list to avoid duplicate sortOrder
- [ ] #7 Fix client/server contract mismatches in Settings page (health fields, import response)

### Low — fix before v0.3
- [ ] #8 Return generic error message in production, log details server-side only
- [ ] #9 Group editor: apply computed expansion state on edit load
- [ ] #10 Add tests for critical paths (config load, import remap, launch escaping, sync drift)

---

## Dependency Upgrades

See [dependency-upgrades.md](dependency-upgrades.md) for full test plan.

Upgrade order (one at a time):
- [ ] @types/node 22→25 (PR #7) — low risk
- [ ] Pino 9→10 (PR #1) — low-medium risk
- [ ] express-rate-limit 7→8 (PR #8) — medium risk
- [ ] TypeScript 5→6 (PR #6) — medium risk
- [ ] Vite 6→8 + plugin-react 4→6 (PR #9 + #5) — upgrade together
- [ ] Tailwind 3→4 (PR #2) — medium-high risk, needs migration tool
- [ ] Zod 3→4 (PR #3) — high risk, do last

---

## Roadmap

### v0.2 — Polish & Daily Driver (target: April 2026)
Goal: Make it reliable enough to use every day without friction.

- [x] Production mode — single `npm start` serves built client, auto-opens browser
- [x] Startup with Windows — option to run server on login (Task Scheduler or startup folder)
- [x] Profile favorites / pin to top — star profiles for priority placement on dashboard
- [x] Last launched timestamp — track usage, enable sort-by-recent
- [x] Duplicate detection — warn when creating a profile with same name/directory as existing
- [x] Profile validation — check that starting directories exist, shells are installed, icons are valid paths before launch
- [x] Profile notes — free-text field for reminders ("uses staging DB", "needs VPN first")

### v0.3 — Power Features (target: May 2026)
Goal: Features that make the tool indispensable for multi-project workflows.

- [ ] Quick launch from system tray — minimize to tray, right-click for profile/group launcher
- [ ] CLI companion — `tm launch "Attention-Guard"` from any terminal, no browser needed
- [ ] Launch history — log of what was launched when, sortable, searchable
- [ ] Keyboard shortcuts — launch profiles/groups from dashboard with hotkeys
- [ ] Bulk operations — select multiple profiles, tag them, delete them, export a subset
- [ ] Group launch delay — stagger tab opens by N seconds for tools that need startup time

### v0.4 — Visual & UX (target: June 2026)
Goal: Refine the experience and add visual features.

- [ ] Color scheme editor — create/customize terminal color schemes from the dashboard
- [ ] Dark/light theme toggle for the dashboard
- [ ] Tab recovery — save/restore open terminal sessions across restarts
- [ ] Profile templates — mark profiles as templates for quick new-profile creation
- [ ] Multi-window coordination — launch groups into specific WT windows by name

---

## Release & Distribution Plan

### Pre-release checklist
- [x] Production build mode working (server serves built client)
- [ ] Test on a clean Windows machine (no dev dependencies)
- [ ] Write README with screenshots, install instructions, and feature overview
- [ ] Create a short demo GIF (~30 seconds) showing: import profiles → customize → launch group
- [ ] Choose a license (MIT is standard for dev tools)
- [ ] Set up GitHub repo (public)

### Distribution channels
- **GitHub** — primary home, releases with Windows executable (pkg or nexe to bundle Node)
- **npm** — `npx terminal-manager` for quick install/run
- **winget** — submit to Windows Package Manager for native install experience (after v0.2 stable)
- **Scoop** — popular with Windows dev tool users, easy to submit a manifest

### Publicizing (in order)
1. **GitHub release** — well-written README with screenshots, tag v0.1.0
2. **r/windowsterminal** — post with demo GIF, frame as "saved workspace launcher for WT"
3. **r/devops** and **r/webdev** — cross-post, emphasize multi-project workflow angle
4. **Windows Terminal GitHub Discussions** — post in Show & Tell, link to the open layout-saving issue (#8590)
5. **Dev.to / Hashnode article** — "I built a session manager for Windows Terminal" walkthrough
6. **X/Twitter** — short video demo, tag @windowsterminal and @nicklandgrebe (WT lead)
7. **Hacker News** — Show HN post once there's some GitHub traction (timing matters — post mid-week morning US time)
8. **LinkedIn** — post from your August Professional Solutions account, position as a productivity tool for consultants

### Metrics to watch after launch
- GitHub stars and issues (signal vs noise)
- Whether people request features or just report bugs (adoption indicator)
- Any forks or PRs (community investment)
- Reddit upvote ratio and comment sentiment
