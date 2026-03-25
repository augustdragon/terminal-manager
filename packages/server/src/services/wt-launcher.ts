import { spawn } from 'child_process';
import type { Logger } from 'pino';
import type { TMProfile, SessionGroup } from '@terminal-manager/shared';

function escapeArg(value: string): string {
  return `"${value.replace(/"/g, '\\"')}"`;
}

/** Append all CLI-supported overrides for a profile */
function appendProfileArgs(args: string[], profile: TMProfile, titleOverride?: string): void {
  // Use the WT profile name if synced, otherwise use commandline directly
  if (profile.wtGuid) {
    args.push('-p', escapeArg(profile.name));
  } else if (profile.commandline) {
    args.push(escapeArg(profile.commandline));
  }
  if (profile.startingDirectory) args.push('-d', escapeArg(profile.startingDirectory));
  if (titleOverride) {
    args.push('--title', escapeArg(titleOverride));
    // Only lock the title when an explicit override is provided
    args.push('--suppressApplicationTitle');
  }
  if (profile.tabColor) args.push('--tabColor', escapeArg(profile.tabColor));
  if (profile.colorScheme) args.push('--colorScheme', escapeArg(profile.colorScheme));
}

export function buildProfileLaunchCommand(profile: TMProfile): string {
  const args = ['wt.exe', 'new-tab'];
  appendProfileArgs(args, profile, profile.name);
  return args.join(' ');
}

export function buildGroupLaunchCommand(
  group: SessionGroup,
  profiles: TMProfile[]
): string {
  const parts: string[] = [];

  group.tabs.forEach((tab, tabIndex) => {
    tab.panes.forEach((pane, paneIndex) => {
      const profile = profiles.find((p) => p.id === pane.profileId);
      if (!profile) return;

      const dir = pane.startingDirectory || profile.startingDirectory;

      // Build a temporary profile with directory override applied
      const effective = dir ? { ...profile, startingDirectory: dir } : profile;

      if (tabIndex === 0 && paneIndex === 0) {
        // Explicitly use new-tab even for the first tab — some wt.exe flags
        // (like --title) don't apply correctly on the implicit first tab
        const args = ['new-tab'];
        appendProfileArgs(args, effective, tab.title || undefined);
        parts.push(args.join(' '));
      } else if (paneIndex === 0) {
        const args = ['new-tab'];
        appendProfileArgs(args, effective, tab.title || undefined);
        parts.push(args.join(' '));
      } else {
        const splitFlag = pane.splitDirection === 'horizontal' ? '-H' : '-V';
        const args = ['split-pane', splitFlag];
        if (pane.splitSize) args.push('-s', pane.splitSize.toString());
        appendProfileArgs(args, effective);
        parts.push(args.join(' '));
      }
    });
  });

  return `wt.exe ${parts.join(' ; ')}`;
}

export function launchCommand(command: string, logger: Logger): void {
  logger.info({ command }, 'Launching Windows Terminal');
  const child = spawn(command, [], {
    shell: true,
    detached: true,
    stdio: 'ignore',
  });
  child.unref();
}
