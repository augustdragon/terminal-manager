import { Router } from 'express';
import type { ConfigStore } from '../services/config-store.js';
import type { SyncService } from '../services/sync.js';
import type { Logger } from 'pino';
import {
  buildProfileLaunchCommand,
  buildGroupLaunchCommand,
  launchCommand,
} from '../services/wt-launcher.js';
import { SyncService as SyncCheck } from '../services/sync.js';
import { validateProfile } from '../services/validate.js';

export const launchRouter = Router();

launchRouter.post('/profile/:id', async (req, res, next) => {
  try {
    const configStore = req.app.locals.configStore as ConfigStore;
    const syncService = req.app.locals.syncService as SyncService;
    const logger = req.app.locals.logger as Logger;

    let profile = configStore.getProfile(req.params.id);
    if (!profile) {
      res.status(404).json({ error: 'Profile not found' });
      return;
    }

    // Auto-sync to WT settings.json if the profile has properties that
    // can only be applied through the settings file (font, opacity, etc.)
    // or if the profile doesn't have a wtGuid yet
    if (SyncCheck.needsSync(profile) || !profile.wtGuid) {
      profile = await syncService.syncProfile(profile);
      logger.info({ name: profile.name, guid: profile.wtGuid }, 'Auto-synced profile before launch');
    }

    // Validate before launch (non-blocking — warnings only)
    const validation = await validateProfile(profile);
    if (validation.issues.length > 0) {
      logger.warn({ issues: validation.issues, profile: profile.name }, 'Profile validation warnings');
    }

    const cmd = buildProfileLaunchCommand(profile);
    launchCommand(cmd, logger);

    // Record launch timestamp
    configStore.updateProfile(req.params.id, { lastLaunchedAt: new Date().toISOString() });
    await configStore.save();

    res.json({
      launched: true,
      command: cmd.display,
      synced: true,
      ...(validation.issues.length > 0 && { warnings: validation.issues }),
    });
  } catch (err) {
    next(err);
  }
});

launchRouter.post('/group/:id', async (req, res, next) => {
  try {
    const configStore = req.app.locals.configStore as ConfigStore;
    const syncService = req.app.locals.syncService as SyncService;
    const logger = req.app.locals.logger as Logger;

    const group = configStore.getGroup(req.params.id);
    if (!group) {
      res.status(404).json({ error: 'Group not found' });
      return;
    }

    // Sync all profiles referenced by the group
    const profileIds = new Set(
      group.tabs.flatMap((tab) => tab.panes.map((pane) => pane.profileId))
    );

    for (const pid of profileIds) {
      const profile = configStore.getProfile(pid);
      if (profile && (SyncCheck.needsSync(profile) || !profile.wtGuid)) {
        await syncService.syncProfile(profile);
      }
    }

    // Workaround: WT doesn't reliably apply --title on the first tab via CLI.
    // Set tabTitle directly on the WT profile in settings.json before launching.
    // Uses explicit tab title if set, otherwise falls back to root pane's profile name.
    const firstTab = group.tabs[0];
    const firstPaneProfile = firstTab ? configStore.getProfile(firstTab.panes[0]?.profileId) : null;
    const firstTabTitle = firstTab?.title || firstPaneProfile?.name;
    const needsTitleWorkaround = firstTabTitle && firstPaneProfile?.wtGuid;

    if (needsTitleWorkaround) {
      await syncService.setTabTitle(firstPaneProfile!.wtGuid!, firstTabTitle!);
    }

    const profiles = configStore.getProfiles();
    const cmd = buildGroupLaunchCommand(group, profiles);
    launchCommand(cmd, logger);

    // Record launch timestamp on all profiles in the group
    const now = new Date().toISOString();
    for (const pid of profileIds) {
      configStore.updateProfile(pid, { lastLaunchedAt: now });
    }
    await configStore.save();

    // Don't clear tabTitle here — WT hot-reloads settings.json, so removing
    // it would revert the tab title while the session is still running.
    // The tabTitle gets overwritten on the next sync or group launch.

    res.json({ launched: true, command: cmd.display });
  } catch (err) {
    next(err);
  }
});

launchRouter.get('/group/:id/preview', (req, res) => {
  const configStore = req.app.locals.configStore as ConfigStore;
  const group = configStore.getGroup(req.params.id);
  if (!group) {
    res.status(404).json({ error: 'Group not found' });
    return;
  }

  const profiles = configStore.getProfiles();
  const cmd = buildGroupLaunchCommand(group, profiles);
  res.json({ command: cmd.display });
});
