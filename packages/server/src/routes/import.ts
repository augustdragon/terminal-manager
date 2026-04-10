import { Router } from 'express';
import { nanoid } from 'nanoid';
import fs from 'fs/promises';
import { execFile } from 'child_process';
import { promisify } from 'util';
import type { WTSettingsService } from '../services/wt-settings.js';
import type { ConfigStore } from '../services/config-store.js';
import type { TMProfile, WTProfile } from '@terminal-manager/shared';
import type { Logger } from 'pino';

const execFileAsync = promisify(execFile);

/** Expand Windows environment variables like %SystemRoot% */
function expandEnvVars(p: string): string {
  return p.replace(/%([^%]+)%/g, (_, name) => process.env[name] || `%${name}%`);
}

/** Check if a commandline's executable is findable */
async function commandlineExists(commandline?: string): Promise<boolean> {
  if (!commandline) return true; // dynamic profiles without commandline are valid
  const exe = expandEnvVars(commandline.split(/\s+/)[0].replace(/"/g, ''));
  // Check as absolute path first
  try {
    await fs.access(exe);
    return true;
  } catch {}
  // Check on PATH
  try {
    await execFileAsync('where.exe', [exe], { timeout: 5000 });
    return true;
  } catch {}
  return false;
}

export const importRouter = Router();

importRouter.get('/wt-profiles', async (req, res, next) => {
  try {
    const wtSettings = req.app.locals.wtSettings as WTSettingsService;
    const configStore = req.app.locals.configStore as ConfigStore;
    const logger = req.app.locals.logger as Logger;
    const wtProfiles = await wtSettings.getProfiles();

    // Build a set of WT GUIDs that Terminal Manager already knows about,
    // either imported from WT (importedFrom) or created in TM and synced (wtGuid)
    const knownGuids = new Set(
      configStore.getProfiles()
        .flatMap((p) => [p.importedFrom, p.wtGuid].filter(Boolean))
    );

    // Only show WT profiles that TM doesn't manage and whose shell exists
    const candidates = wtProfiles.filter((p) => !knownGuids.has(p.guid));
    const result = [];
    for (const p of candidates) {
      const valid = await commandlineExists(p.commandline);
      if (valid) {
        result.push({ ...p, alreadyImported: false });
      } else {
        logger.info({ name: p.name, commandline: p.commandline }, 'Skipping import candidate — shell not found');
      }
    }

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
