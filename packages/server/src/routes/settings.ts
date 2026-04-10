import { Router } from 'express';
import { nanoid } from 'nanoid';
import type { ConfigStore } from '../services/config-store.js';

export const settingsRouter = Router();

settingsRouter.get('/', async (req, res, next) => {
  try {
    const configStore = req.app.locals.configStore as ConfigStore;
    const config = configStore.getConfig();
    res.json(config.settings);
  } catch (err) {
    next(err);
  }
});

settingsRouter.get('/export', async (req, res, next) => {
  try {
    const configStore = req.app.locals.configStore as ConfigStore;
    const config = configStore.getConfig();
    const exportData = {
      profiles: config.profiles,
      groups: config.groups,
      settings: config.settings,
    };
    res.setHeader('Content-Disposition', 'attachment; filename="terminal-manager-config.json"');
    res.setHeader('Content-Type', 'application/json');
    res.json(exportData);
  } catch (err) {
    next(err);
  }
});

settingsRouter.post('/import', async (req, res, next) => {
  try {
    const configStore = req.app.locals.configStore as ConfigStore;
    const { profiles = [], groups = [] } = req.body as { profiles?: any[]; groups?: any[] };

    const existingProfiles = configStore.getProfiles();
    const existingGroups = configStore.getGroups();
    const existingProfileIds = new Set(existingProfiles.map((p) => p.id));
    const existingGroupIds = new Set(existingGroups.map((g) => g.id));

    let importedProfiles = 0;
    let importedGroups = 0;
    const now = new Date().toISOString();

    // Build old-ID → new-ID map so group pane references can be remapped
    const profileIdMap = new Map<string, string>();

    for (const profile of profiles) {
      if (existingProfileIds.has(profile.id)) continue;
      const newId = nanoid();
      profileIdMap.set(profile.id, newId);
      const imported = {
        ...profile,
        id: newId,
        createdAt: now,
        updatedAt: now,
      };
      configStore.addProfile(imported);
      importedProfiles++;
    }

    for (const group of groups) {
      if (existingGroupIds.has(group.id)) continue;
      // Remap pane profileId references to new IDs
      const remappedTabs = (group.tabs || []).map((tab: any) => ({
        ...tab,
        panes: (tab.panes || []).map((pane: any) => ({
          ...pane,
          profileId: profileIdMap.get(pane.profileId) || pane.profileId,
        })),
      }));
      const imported = {
        ...group,
        id: nanoid(),
        tabs: remappedTabs,
        createdAt: now,
        updatedAt: now,
      };
      configStore.addGroup(imported);
      importedGroups++;
    }

    await configStore.save();
    res.json({ importedProfiles, importedGroups });
  } catch (err) {
    next(err);
  }
});

