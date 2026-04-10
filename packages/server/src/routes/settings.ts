import { Router } from 'express';
import { nanoid } from 'nanoid';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import type { Logger } from 'pino';
import type { ConfigStore } from '../services/config-store.js';

const execFileAsync = promisify(execFile);
const __dirname = dirname(fileURLToPath(import.meta.url));
const TASK_NAME = 'TerminalManager';
const SERVER_ENTRY = resolve(__dirname, '../../dist/index.js');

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

settingsRouter.get('/startup', async (_req, res) => {
  try {
    await execFileAsync('schtasks.exe', ['/query', '/tn', TASK_NAME]);
    res.json({ enabled: true });
  } catch {
    res.json({ enabled: false });
  }
});

settingsRouter.post('/startup', async (req, res, next) => {
  try {
    const logger = req.app.locals.logger as Logger;
    const { enabled } = req.body as { enabled: boolean };

    if (enabled) {
      const nodeExe = process.execPath;
      const command = `"${nodeExe}" "${SERVER_ENTRY}"`;
      await execFileAsync('schtasks.exe', [
        '/create',
        '/tn', TASK_NAME,
        '/tr', command,
        '/sc', 'onlogon',
        '/rl', 'limited',
        '/f',
      ]);
      logger.info({ command }, 'Registered startup task');
    } else {
      await execFileAsync('schtasks.exe', ['/delete', '/tn', TASK_NAME, '/f']);
      logger.info('Removed startup task');
    }

    res.json({ enabled });
  } catch (err) {
    next(err);
  }
});
