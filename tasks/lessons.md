## Lessons Learned

### WT settings.json is the integration point, not wt.exe CLI
**What happened:** Initial approach relied on wt.exe CLI flags for everything (color scheme, title, etc.). Many properties can't be set via CLI (font, opacity, background image, acrylic). Startup commands also couldn't be passed as CLI args — WT tried to execute the composite string as a file path.
**Rule:** Sync profiles to WT's settings.json first, then launch with `-p "Name"`. The CLI is for tab orchestration (new-tab, split-pane), not profile configuration.

### WT --title doesn't work reliably on the first tab
**What happened:** The `--title` CLI flag was ignored on the first tab of a `wt.exe` command, even with explicit `new-tab`. Other tabs worked fine.
**Rule:** For group launches, set `tabTitle` and `suppressApplicationTitle` directly in the WT profile's settings.json entry before launching. Don't use a timed cleanup — WT hot-reloads settings.json and will revert the title.

### JSON.stringify strips undefined — use null for clearing fields
**What happened:** When the profile editor cleared a field (e.g., backgroundImage), the form set it to `undefined`. `JSON.stringify` stripped the key entirely, so the server never knew the field was cleared. Old values persisted.
**Rule:** Client sends `null` for cleared fields. Server treats `null` as "delete this key." Zod schemas need `.nullable()` on the update variant. Create schemas should NOT accept null — just omit the field.

### Synced profiles show up in import list
**What happened:** Profiles created in Terminal Manager and synced to WT appeared in the "Import from Windows Terminal" list, confusing the user.
**Rule:** Filter by both `importedFrom` AND `wtGuid` when excluding managed profiles. Same pattern applies to the shells endpoint — exclude TM-managed profiles from the shell dropdown.

### WT hot-reloads settings.json — both a feature and a hazard
**What happened:** Discovered that WT watches settings.json and reloads on change. This is why sync works without restarting WT. But it also means any temporary modifications (like tabTitle for the first-tab workaround) get picked up immediately, and removing them reverts the running session.
**Rule:** Treat settings.json writes as live mutations. Don't write-then-cleanup — the cleanup will affect running sessions.

### MANAGED_FIELDS pattern prevents stale data in WT profiles
**What happened:** When a user cleared a field (e.g., backgroundImage), the sync service only set fields that had values. The old WT profile still had the field from a previous sync, and the "preserve unknown keys" logic kept it alive.
**Rule:** Explicitly separate managed fields (set authoritatively by TM) from unmanaged fields (preserved from WT). Managed fields are only set if they have a value — omission means "clear." Unmanaged fields pass through untouched.

### Form state needs to match the full save contract
**What happened:** The profile editor form had fields as `undefined` that the API expected as part of the update payload. The mutation had to convert `undefined` → `null` before sending. This was a source of multiple bugs.
**Rule:** For edit forms, the mutation layer should explicitly convert the form state to the API contract: `undefined` → `null` for updates, omit for creates. Don't rely on implicit JSON serialization behavior.

### Express route ordering matters for parameterized routes
**What happened:** PUT `/reorder` was initially placed after `/:id`, so Express matched "reorder" as an ID parameter.
**Rule:** Static routes (like `/reorder`) must be defined before parameterized routes (like `/:id`).

### Drift detection must use the same transform as the sync writer
**What happened:** The sync status endpoint compared raw `tm.commandline` against `wt.commandline`, but the sync service bakes `startupCommand` into the commandline before writing to WT. Every profile with a startup command showed as permanently "drifted" even right after a push.
**Rule:** When comparing source-of-truth values against synced output, apply the same transformations the sync writer uses. Don't compare raw input against transformed output.
