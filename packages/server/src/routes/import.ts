import { Router } from 'express';
import { nanoid } from 'nanoid';
import type { WTSettingsService } from '../services/wt-settings.js';
import type { ConfigStore } from '../services/config-store.js';
import type { TMProfile, WTProfile } from '@terminal-manager/shared';
import type { Logger } from 'pino';

export const importRouter = Router();

importRouter.get('/wt-profiles', async (req, res, next) => {
  try {
    const wtSettings = req.app.locals.wtSettings as WTSettingsService;
    const configStore = req.app.locals.configStore as ConfigStore;
    const wtProfiles = await wtSettings.getProfiles();
    const existingImports = new Set(
      configStore.getProfiles()
        .filter((p) => p.importedFrom)
        .map((p) => p.importedFrom)
    );

    const result = wtProfiles.map((p) => ({
      ...p,
      alreadyImported: existingImports.has(p.guid),
    }));

    res.json(result);
  } catch (err) {
    next(err);
  }
});

importRouter.post('/wt-profiles', async (req, res, next) => {
  try {
    const { guids } = req.body as { guids: string[] };
    if (!Array.isArray(guids) || guids.length === 0) {
      res.status(400).json({ error: 'guids array is required' });
      return;
    }

    const wtSettings = req.app.locals.wtSettings as WTSettingsService;
    const configStore = req.app.locals.configStore as ConfigStore;
    const logger = req.app.locals.logger as Logger;
    const wtProfiles = await wtSettings.getProfiles();

    const imported: TMProfile[] = [];
    const now = new Date().toISOString();

    for (const guid of guids) {
      // Skip if already imported
      const existing = configStore.getProfiles().find((p) => p.importedFrom === guid);
      if (existing) {
        logger.info({ guid }, 'Profile already imported, skipping');
        continue;
      }

      const wtp = wtProfiles.find((p) => p.guid === guid);
      if (!wtp) {
        logger.warn({ guid }, 'Profile not found in WT settings');
        continue;
      }

      const profile: TMProfile = {
        id: nanoid(),
        name: wtp.name,
        commandline: wtp.commandline,
        startingDirectory: wtp.startingDirectory,
        icon: wtp.icon,
        colorScheme: wtp.colorScheme,
        tabColor: wtp.tabColor,
        backgroundImage: wtp.backgroundImage,
        backgroundImageOpacity: wtp.backgroundImageOpacity,
        font: wtp.font,
        opacity: wtp.opacity,
        useAcrylic: wtp.useAcrylic,
        importedFrom: wtp.guid,
        wtGuid: wtp.guid,
        tags: [],
        createdAt: now,
        updatedAt: now,
      };

      configStore.addProfile(profile);
      imported.push(profile);
    }

    await configStore.save();
    logger.info({ count: imported.length }, 'Profiles imported');
    res.json({ imported });
  } catch (err) {
    next(err);
  }
});
