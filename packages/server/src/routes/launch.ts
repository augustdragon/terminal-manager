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

    const command = buildProfileLaunchCommand(profile);
    launchCommand(command, logger);
    res.json({ launched: true, command, synced: true });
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
    // If the first tab has an explicit title, set tabTitle directly on the
    // WT profile in settings.json before launching, then clear it after.
    const firstTab = group.tabs[0];
    const firstPaneProfile = firstTab ? configStore.getProfile(firstTab.panes[0]?.profileId) : null;
    const needsTitleWorkaround = firstTab?.title && firstPaneProfile?.wtGuid;

    if (needsTitleWorkaround) {
      await syncService.setTabTitle(firstPaneProfile!.wtGuid!, firstTab.title!);
    }

    const profiles = configStore.getProfiles();
    const command = buildGroupLaunchCommand(group, profiles);
    launchCommand(command, logger);

    // Clear the temporary tabTitle after a brief delay to let WT read it
    if (needsTitleWorkaround) {
      setTimeout(async () => {
        try {
          await syncService.clearTabTitle(firstPaneProfile!.wtGuid!);
          logger.debug({ profile: firstPaneProfile!.name }, 'Cleared temporary tabTitle');
        } catch (err) {
          logger.warn({ err }, 'Failed to clear temporary tabTitle');
        }
      }, 3000);
    }

    res.json({ launched: true, command });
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
  const command = buildGroupLaunchCommand(group, profiles);
  res.json({ command });
});
