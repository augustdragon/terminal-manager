import { spawn } from 'child_process';
import type { Logger } from 'pino';
import type { TMProfile, SessionGroup } from '@terminal-manager/shared';

export interface LaunchCommand {
  exe: string;
  args: string[];
  /** Human-readable display string for UI preview */
  display: string;
}

/** Append all CLI-supported overrides for a profile */
function appendProfileArgs(args: string[], profile: TMProfile, titleOverride?: string): void {
  if (profile.wtGuid) {
    args.push('-p', profile.name);
  } else if (profile.commandline) {
    args.push(profile.commandline);
  }
  if (profile.startingDirectory) args.push('-d', profile.startingDirectory);
  if (titleOverride) {
    args.push('--title', titleOverride);
    args.push('--suppressApplicationTitle');
  }
  if (profile.tabColor) args.push('--tabColor', profile.tabColor);
  if (profile.colorScheme) args.push('--colorScheme', profile.colorScheme);
}

export function buildProfileLaunchCommand(profile: TMProfile): LaunchCommand {
  const args = ['new-tab'];
  appendProfileArgs(args, profile, profile.name);
  return {
    exe: 'wt.exe',
    args,
    display: `wt.exe ${args.join(' ')}`,
  };
}

export function buildGroupLaunchCommand(
  group: SessionGroup,
  profiles: TMProfile[]
): LaunchCommand {
  const args: string[] = [];

  group.tabs.forEach((tab, tabIndex) => {
    // Resolve the tab title once: explicit title, or root pane's profile name.
    const rootProfile = profiles.find((p) => p.id === tab.panes[0]?.profileId);
    const tabTitle = tab.title || rootProfile?.name;

    tab.panes.forEach((pane, paneIndex) => {
      const profile = profiles.find((p) => p.id === pane.profileId);
      if (!profile) return;

      const dir = pane.startingDirectory || profile.startingDirectory;
      const effective = dir ? { ...profile, startingDirectory: dir } : profile;

      // Add WT subcommand separator between commands
      if (args.length > 0) {
        args.push(';');
      }

      if (paneIndex === 0) {
        args.push('new-tab');
      } else {
        const splitFlag = pane.splitDirection === 'horizontal' ? '-H' : '-V';
        args.push('split-pane', splitFlag);
        if (pane.splitSize) args.push('-s', pane.splitSize.toString());
      }
      // Apply the same title to every pane so WT doesn't change
      // the tab label when focus shifts between panes.
      appendProfileArgs(args, effective, tabTitle);
    });
  });

  return {
    exe: 'wt.exe',
    args,
    display: `wt.exe ${args.join(' ')}`,
  };
}

export function launchCommand(cmd: LaunchCommand, logger: Logger): void {
  logger.info({ command: cmd.display }, 'Launching Windows Terminal');
  const child = spawn(cmd.exe, cmd.args, {
    detached: true,
    stdio: 'ignore',
  });
  child.unref();
}
