## Roadmap

### v0.2 — Polish & Daily Driver (target: April 2026)
Goal: Make it reliable enough to use every day without friction.

- [ ] Production mode — single `npm start` serves built client, auto-opens browser
- [ ] Startup with Windows — option to run server on login (Task Scheduler or startup folder)
- [ ] Profile favorites / pin to top — star profiles for priority placement on dashboard
- [ ] Last launched timestamp — track usage, enable sort-by-recent
- [ ] Duplicate detection — warn when creating a profile with same name/directory as existing
- [ ] Profile validation — check that starting directories exist, shells are installed, icons are valid paths before launch
- [ ] Profile notes — free-text field for reminders ("uses staging DB", "needs VPN first")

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
- [ ] Production build mode working (server serves built client)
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
