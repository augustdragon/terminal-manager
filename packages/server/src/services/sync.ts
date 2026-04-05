import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import type { Logger } from 'pino';
import type { TMProfile, WTSettings, WTProfile } from '@terminal-manager/shared';
import { MAX_BACKUPS } from '@terminal-manager/shared';
import type { ConfigStore } from './config-store.js';

/**
 * Detect the shell type from a commandline string.
 */
function detectShellType(commandline?: string): 'powershell' | 'cmd' | 'bash' | 'unknown' {
  if (!commandline) return 'powershell';
  const lower = commandline.toLowerCase();
  if (lower.includes('pwsh') || lower.includes('powershell')) return 'powershell';
  if (lower.includes('cmd.exe')) return 'cmd';
  if (lower.includes('bash') || lower.includes('wsl')) return 'bash';
  return 'unknown';
}

/**
 * Build a commandline that starts the shell and runs a startup command.
 * The shell stays open after the command executes.
 */
export function buildCommandlineWithStartup(baseCommandline: string | undefined, startupCommand: string): string {
  const shell = detectShellType(baseCommandline);
  const base = baseCommandline || 'powershell.exe';

  switch (shell) {
    case 'powershell':
      return `${base} -NoExit -Command "& { ${startupCommand} }"`;
    case 'cmd':
      return `${base} /K ${startupCommand}`;
    case 'bash':
      return `${base} -c "${startupCommand}; exec bash"`;
    default:
      return `${base} -NoExit -Command "& { ${startupCommand} }"`;
  }
}

export class SyncService {
  constructor(
    private configStore: ConfigStore,
    private logger: Logger
  ) {}

  /**
   * Sync a single profile to WT settings.json.
   * Creates or updates the WT profile, assigns a GUID if needed.
   * Returns the updated TMProfile with wtGuid set.
   */
  async syncProfile(profile: TMProfile): Promise<TMProfile> {
    const wtPath = this.configStore.getConfig().settings.wtSettingsPath;
    const raw = await fs.readFile(wtPath, 'utf-8');
    const settings = JSON.parse(raw) as WTSettings;

    // Backup before write
    if (this.configStore.getConfig().settings.backupBeforeSync) {
      await this.backup(wtPath);
    }

    let wtGuid = profile.wtGuid;
    const existingIdx = wtGuid
      ? settings.profiles.list.findIndex((p) => p.guid === wtGuid)
      : -1;

    if (existingIdx >= 0) {
      // Update existing WT profile
      settings.profiles.list[existingIdx] = this.toWTProfile(
        profile,
        settings.profiles.list[existingIdx]
      );
      this.logger.info({ name: profile.name, guid: wtGuid }, 'Updated WT profile');
    } else {
      // Create new WT profile with a fresh GUID
      wtGuid = `{${crypto.randomUUID()}}`;
      const wtProfile = this.toWTProfile(profile, { guid: wtGuid, name: profile.name });
      settings.profiles.list.push(wtProfile);
      this.logger.info({ name: profile.name, guid: wtGuid }, 'Created new WT profile');
    }

    // Write WT settings back (4-space indent to match WT's formatting)
    const tmpPath = wtPath + '.tmp';
    await fs.writeFile(tmpPath, JSON.stringify(settings, null, 4), 'utf-8');
    await fs.rename(tmpPath, wtPath);

    // Update our profile with the GUID and persist
    const updated = this.configStore.updateProfile(profile.id, { wtGuid });
    await this.configStore.save();

    return updated || profile;
  }

  /**
   * Sync all profiles that have visual properties requiring settings.json.
   */
  async syncAll(): Promise<{ synced: number; errors: string[] }> {
    const profiles = this.configStore.getProfiles();
    let synced = 0;
    const errors: string[] = [];

    for (const profile of profiles) {
      try {
        await this.syncProfile(profile);
        synced++;
      } catch (err) {
        const msg = `Failed to sync "${profile.name}": ${(err as Error).message}`;
        errors.push(msg);
        this.logger.error({ err, profileId: profile.id }, msg);
      }
    }

    return { synced, errors };
  }

  /**
   * Temporarily set tabTitle and suppressApplicationTitle on a WT profile.
   * Used before group launches so the first tab's --title flag sticks.
   * Call clearTabTitle() after launching to remove the override.
   */
  async setTabTitle(wtGuid: string, title: string): Promise<void> {
    const wtPath = this.configStore.getConfig().settings.wtSettingsPath;
    const raw = await fs.readFile(wtPath, 'utf-8');
    const settings = JSON.parse(raw) as WTSettings;

    const profile = settings.profiles.list.find((p) => p.guid === wtGuid);
    if (!profile) return;

    (profile as Record<string, unknown>).tabTitle = title;
    (profile as Record<string, unknown>).suppressApplicationTitle = true;

    const tmpPath = wtPath + '.tmp';
    await fs.writeFile(tmpPath, JSON.stringify(settings, null, 4), 'utf-8');
    await fs.rename(tmpPath, wtPath);
  }

  /**
   * Remove temporary tabTitle/suppressApplicationTitle from a WT profile.
   */
  async clearTabTitle(wtGuid: string): Promise<void> {
    const wtPath = this.configStore.getConfig().settings.wtSettingsPath;
    const raw = await fs.readFile(wtPath, 'utf-8');
    const settings = JSON.parse(raw) as WTSettings;

    const profile = settings.profiles.list.find((p) => p.guid === wtGuid);
    if (!profile) return;

    delete (profile as Record<string, unknown>).tabTitle;
    delete (profile as Record<string, unknown>).suppressApplicationTitle;

    const tmpPath = wtPath + '.tmp';
    await fs.writeFile(tmpPath, JSON.stringify(settings, null, 4), 'utf-8');
    await fs.rename(tmpPath, wtPath);
  }

  /** Check if a profile has properties that can only be applied via settings.json */
  static needsSync(profile: TMProfile): boolean {
    return !!(
      profile.font?.face ||
      profile.font?.size ||
      profile.opacity != null ||
      profile.useAcrylic ||
      profile.backgroundImage ||
      profile.backgroundImageOpacity != null ||
      profile.startupCommand
    );
  }

  /** Fields that Terminal Manager manages — these are set authoritatively from the TM profile */
  private static readonly MANAGED_FIELDS = new Set([
    'name', 'commandline', 'startingDirectory', 'icon', 'colorScheme',
    'tabColor', 'backgroundImage', 'backgroundImageOpacity', 'font',
    'opacity', 'useAcrylic', 'suppressApplicationTitle', 'tabTitle',
  ]);

  private toWTProfile(tm: TMProfile, base: Partial<WTProfile>): WTProfile {
    // Start with unknown/unmanaged keys from the existing WT profile (e.g., "source", "hidden")
    const wt: WTProfile = { guid: base.guid || `{${crypto.randomUUID()}}`, name: tm.name };

    for (const [key, val] of Object.entries(base)) {
      if (!SyncService.MANAGED_FIELDS.has(key) && key !== 'guid') {
        (wt as Record<string, unknown>)[key] = val;
      }
    }

    // Set managed fields — only include if they have a value, omit to clear
    // If there's a startup command, bake it into the commandline
    if (tm.startupCommand) {
      wt.commandline = buildCommandlineWithStartup(tm.commandline, tm.startupCommand);
    } else if (tm.commandline) {
      wt.commandline = tm.commandline;
    }
    if (tm.startingDirectory) wt.startingDirectory = tm.startingDirectory;
    if (tm.icon) wt.icon = tm.icon;
    if (tm.colorScheme) wt.colorScheme = tm.colorScheme;
    if (tm.tabColor) wt.tabColor = tm.tabColor;
    if (tm.backgroundImage) wt.backgroundImage = tm.backgroundImage;
    if (tm.backgroundImageOpacity != null) wt.backgroundImageOpacity = tm.backgroundImageOpacity;
    if (tm.font) wt.font = tm.font;
    if (tm.opacity != null) wt.opacity = tm.opacity;
    if (tm.useAcrylic != null) wt.useAcrylic = tm.useAcrylic;

    // Profiles with a startup command need suppressApplicationTitle in the
    // WT profile itself (not just the CLI flag) to prevent the startup
    // process from overriding the tab title set by --title during group launches
    if (tm.startupCommand) {
      (wt as Record<string, unknown>).suppressApplicationTitle = true;
    }

    return wt;
  }

  private async backup(wtPath: string): Promise<void> {
    const dir = path.dirname(wtPath);
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = path.join(dir, `settings.json.bak.${timestamp}`);

    await fs.copyFile(wtPath, backupPath);
    this.logger.info({ backupPath }, 'Backed up WT settings');

    // Clean old backups, keep only MAX_BACKUPS
    const files = await fs.readdir(dir);
    const backups = files
      .filter((f) => f.startsWith('settings.json.bak.'))
      .sort()
      .reverse();

    for (const old of backups.slice(MAX_BACKUPS)) {
      await fs.unlink(path.join(dir, old));
      this.logger.debug({ file: old }, 'Removed old backup');
    }
  }
}
