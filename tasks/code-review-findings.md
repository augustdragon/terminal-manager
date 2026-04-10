# Repository Code Review Findings

## Findings

### 1. Unauthenticated privileged local API surface

- File and line reference:
  [packages/server/src/index.ts:55](/d:/Dev/terminal-manager/packages/server/src/index.ts#L55),
  [packages/server/src/index.ts:87](/d:/Dev/terminal-manager/packages/server/src/index.ts#L87),
  [packages/server/src/routes/launch.ts:14](/d:/Dev/terminal-manager/packages/server/src/routes/launch.ts#L14),
  [packages/server/src/routes/browse.ts:11](/d:/Dev/terminal-manager/packages/server/src/routes/browse.ts#L11)
- Severity: `Critical`
- Description of the problem:
  The server exposes process-launching and native-dialog endpoints with no authentication, no CSRF protection, and it listens on the default Express host instead of explicitly binding to loopback. In production, CORS is disabled entirely, but that does not stop cross-site form posts to `localhost`, and binding to all interfaces can expose these endpoints to the local network depending on firewall settings. That makes `/api/launch/*`, `/api/browse/*`, and `/api/sync` a control plane for the user's machine.
- Recommended fix or approach:
  Bind to `127.0.0.1` by default, require an auth token or desktop-session secret for all non-read-only routes, and add strict Origin/CSRF validation. Treat launch/browse routes as privileged operations.

### 2. Shell injection risk in Windows Terminal launch path

- File and line reference:
  [packages/server/src/services/wt-launcher.ts:5](/d:/Dev/terminal-manager/packages/server/src/services/wt-launcher.ts#L5),
  [packages/server/src/services/wt-launcher.ts:72](/d:/Dev/terminal-manager/packages/server/src/services/wt-launcher.ts#L72)
- Severity: `High`
- Description of the problem:
  Launch commands are assembled as a single shell string and executed with `spawn(..., { shell: true })`. User-controlled values like profile names, titles, command lines, directories, and color fields are only quote-wrapped with `\"`, which is not safe for `cmd.exe` parsing. A malicious value containing quotes can break out of the argument and inject extra shell syntax.
- Recommended fix or approach:
  Stop using `shell: true` here. Invoke `wt.exe` directly with an argument array and let Node handle argument escaping. If command composition with `;` is required for `wt`, build only the `wt` subcommand string and still pass it as data to `wt.exe`, not to the shell.

### 3. Config initialization can silently destroy an existing config

- File and line reference:
  [packages/server/src/services/config-store.ts:20](/d:/Dev/terminal-manager/packages/server/src/services/config-store.ts#L20),
  [packages/server/src/services/config-store.ts:24](/d:/Dev/terminal-manager/packages/server/src/services/config-store.ts#L24),
  [packages/server/src/services/config-store.ts:26](/d:/Dev/terminal-manager/packages/server/src/services/config-store.ts#L26)
- Severity: `High`
- Description of the problem:
  `initialize()` catches every failure while reading/parsing config and silently replaces the existing config with a fresh one. A malformed JSON file, partial write, permission problem, or transient read failure will look like "no config," and the code immediately persists a brand-new config over the old state. It also never validates loaded JSON against `AppConfigSchema`.
- Recommended fix or approach:
  Only create a new config on `ENOENT`. Parse and schema-validate existing config separately, and fail startup with a clear error if the file is unreadable or invalid. Consider writing a `.corrupt` backup instead of overwriting.

### 4. Config import breaks group-to-profile references

- File and line reference:
  [packages/server/src/routes/settings.ts:48](/d:/Dev/terminal-manager/packages/server/src/routes/settings.ts#L48),
  [packages/server/src/routes/settings.ts:60](/d:/Dev/terminal-manager/packages/server/src/routes/settings.ts#L60)
- Severity: `High`
- Description of the problem:
  Config import generates new profile IDs but imports groups unchanged. Any imported group that references imported profiles by `pane.profileId` will still point at the old IDs, so imported groups can become unusable immediately after import.
- Recommended fix or approach:
  Build an old-ID to new-ID map while importing profiles, then rewrite every imported group's `tabs[].panes[].profileId` through that map before saving. Validate the imported payload before mutating state.

### 5. Native browse dialogs block the entire server

- File and line reference:
  [packages/server/src/routes/browse.ts:31](/d:/Dev/terminal-manager/packages/server/src/routes/browse.ts#L31),
  [packages/server/src/routes/browse.ts:74](/d:/Dev/terminal-manager/packages/server/src/routes/browse.ts#L74)
- Severity: `Medium`
- Description of the problem:
  Both browse endpoints use `execSync`, so the entire Node event loop is blocked while the native dialog is open. One user leaving the picker open for 60 seconds stalls every other request.
- Recommended fix or approach:
  Use an async child-process API and isolate the dialog flow from the main request path, or move native dialogs into the desktop shell layer rather than the HTTP server.

### 6. Reordering produces unstable sort state

- File and line reference:
  [packages/server/src/routes/profiles.ts:20](/d:/Dev/terminal-manager/packages/server/src/routes/profiles.ts#L20),
  [packages/server/src/routes/groups.ts:14](/d:/Dev/terminal-manager/packages/server/src/routes/groups.ts#L14)
- Severity: `Medium`
- Description of the problem:
  Reorder operations only rewrite `sortOrder` for the submitted IDs. The dashboard submits filtered IDs, so items hidden by search keep their old `sortOrder`, which creates duplicate order values and unstable ordering when the full list is shown again.
- Recommended fix or approach:
  Reorder against the full stored list, not the filtered subset. Either send the complete ordered ID list from the client or have the server merge the visible reorder into the full sequence deterministically.

### 7. Client/server contract mismatches in Settings page

- File and line reference:
  [packages/client/src/pages/Settings.tsx:80](/d:/Dev/terminal-manager/packages/client/src/pages/Settings.tsx#L80),
  [packages/client/src/pages/Settings.tsx:205](/d:/Dev/terminal-manager/packages/client/src/pages/Settings.tsx#L205),
  [packages/client/src/pages/Settings.tsx:287](/d:/Dev/terminal-manager/packages/client/src/pages/Settings.tsx#L287),
  [packages/server/src/routes/health.ts:13](/d:/Dev/terminal-manager/packages/server/src/routes/health.ts#L13),
  [packages/server/src/routes/settings.ts:73](/d:/Dev/terminal-manager/packages/server/src/routes/settings.ts#L73)
- Severity: `Medium`
- Description of the problem:
  The settings UI expects fields the server never returns. `health.port` and `health.backupBeforeSync` do not exist, so the UI shows fallback values rather than real config. The config import success message expects `profilesAdded/groupsAdded`, but the API returns `importedProfiles/importedGroups`, so the success text prints `undefined`.
- Recommended fix or approach:
  Define shared response types for these endpoints and use them on both client and server. Either change the server payloads or update the client to match the actual contract.

### 8. Error responses leak internal details

- File and line reference:
  [packages/server/src/middleware/error-handler.ts:12](/d:/Dev/terminal-manager/packages/server/src/middleware/error-handler.ts#L12)
- Severity: `Low`
- Description of the problem:
  Unhandled exceptions return `err.message` to the client. That leaks internal details from filesystem errors, JSON parsing errors, child-process failures, and other implementation internals.
- Recommended fix or approach:
  Return a generic message in production and log the full error server-side only. If richer client errors are needed, use explicit typed operational errors instead of raw exceptions.

### 9. Group editor drops computed expansion state

- File and line reference:
  [packages/client/src/pages/GroupEditor.tsx:116](/d:/Dev/terminal-manager/packages/client/src/pages/GroupEditor.tsx#L116),
  [packages/client/src/pages/GroupEditor.tsx:136](/d:/Dev/terminal-manager/packages/client/src/pages/GroupEditor.tsx#L136)
- Severity: `Low`
- Description of the problem:
  Edit-mode tab expansion state is computed but never applied. The code builds `expanded` and then drops it, so existing groups load collapsed instead of expanded as the comment says.
- Recommended fix or approach:
  Call `setExpandedTabs(expanded)` after building the object, and key it by the generated tab keys rather than the numeric index.

### 10. No automated tests for critical paths

- File and line reference:
  [package.json:10](/d:/Dev/terminal-manager/package.json#L10)
- Severity: `Low`
- Description of the problem:
  There are no test files for critical paths. `npm test -- --run` exits with "No test files found," which leaves config migration/import, launch command generation, and sync behavior unguarded.
- Recommended fix or approach:
  Add focused tests around config loading/validation, import ID remapping, launch command generation/escaping, and sync drift detection.

## Overall Impressions

The repo is structurally understandable: shared types, a small Express API, and a React client with straightforward flows. The biggest risk is that the server currently acts like a privileged local automation endpoint without the protections that kind of surface requires.

Address first, in order:

1. Remove `shell: true` command execution.
2. Fix config load/import correctness bugs.
3. Secure the server surface and its trust model.

## Verification Notes

- `npm test -- --run` found no test files.
- `npm run build` reached the client build and then failed in this environment with `spawn EPERM`, so build success was not used as a correctness signal.
