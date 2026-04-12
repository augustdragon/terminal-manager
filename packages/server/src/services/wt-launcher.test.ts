import { describe, it, expect } from 'vitest';
import { buildProfileLaunchCommand, buildGroupLaunchCommand } from './wt-launcher.js';
import type { TMProfile, SessionGroup } from '@terminal-manager/shared';

const now = new Date().toISOString();

function makeProfile(overrides: Partial<TMProfile> = {}): TMProfile {
  return {
    id: 'test-id',
    name: 'Test Profile',
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe('buildProfileLaunchCommand', () => {
  it('uses profile name with -p flag when wtGuid is set', () => {
    const cmd = buildProfileLaunchCommand(makeProfile({ wtGuid: 'some-guid' }));
    expect(cmd.exe).toBe('wt.exe');
    expect(cmd.args).toContain('-p');
    expect(cmd.args).toContain('Test Profile');
  });

  it('uses commandline directly when no wtGuid', () => {
    const cmd = buildProfileLaunchCommand(makeProfile({ commandline: 'pwsh.exe' }));
    expect(cmd.args).toContain('pwsh.exe');
    expect(cmd.args).not.toContain('-p');
  });

  it('includes starting directory', () => {
    const cmd = buildProfileLaunchCommand(makeProfile({
      wtGuid: 'guid',
      startingDirectory: 'C:\\Projects',
    }));
    expect(cmd.args).toContain('-d');
    expect(cmd.args).toContain('C:\\Projects');
  });

  it('includes tab color and color scheme', () => {
    const cmd = buildProfileLaunchCommand(makeProfile({
      wtGuid: 'guid',
      tabColor: '#FF0000',
      colorScheme: 'One Half Dark',
    }));
    expect(cmd.args).toContain('--tabColor');
    expect(cmd.args).toContain('#FF0000');
    expect(cmd.args).toContain('--colorScheme');
    expect(cmd.args).toContain('One Half Dark');
  });

  it('does not use shell metacharacters in args', () => {
    const cmd = buildProfileLaunchCommand(makeProfile({
      wtGuid: 'guid',
      name: 'test & calc',
      startingDirectory: 'C:\\path | whoami',
    }));
    // Values should be passed as-is (spawn handles escaping)
    expect(cmd.args).toContain('test & calc');
    expect(cmd.args).toContain('C:\\path | whoami');
    // No shell interpretation — these are safe array elements
  });
});

describe('buildGroupLaunchCommand', () => {
  it('joins multiple tabs with semicolons', () => {
    const profiles = [makeProfile({ id: 'p1', wtGuid: 'g1', name: 'Shell A' })];
    const group: SessionGroup = {
      id: 'grp',
      name: 'Test Group',
      tabs: [
        { panes: [{ profileId: 'p1' }] },
        { panes: [{ profileId: 'p1' }] },
      ],
      createdAt: now,
      updatedAt: now,
    };
    const cmd = buildGroupLaunchCommand(group, profiles);
    expect(cmd.args.filter((a) => a === ';').length).toBe(1);
  });

  it('uses split-pane for additional panes in a tab', () => {
    const profiles = [makeProfile({ id: 'p1', wtGuid: 'g1', name: 'Shell' })];
    const group: SessionGroup = {
      id: 'grp',
      name: 'Test Group',
      tabs: [
        {
          panes: [
            { profileId: 'p1' },
            { profileId: 'p1', splitDirection: 'vertical' },
          ],
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    const cmd = buildGroupLaunchCommand(group, profiles);
    expect(cmd.args).toContain('split-pane');
    expect(cmd.args).toContain('-V');
  });

  it('defaults tab title to root pane profile name when no explicit title', () => {
    const profiles = [
      makeProfile({ id: 'p1', wtGuid: 'g1', name: 'Root Shell' }),
      makeProfile({ id: 'p2', wtGuid: 'g2', name: 'Split Shell' }),
    ];
    const group: SessionGroup = {
      id: 'grp',
      name: 'Test Group',
      tabs: [
        {
          panes: [
            { profileId: 'p1' },
            { profileId: 'p2', splitDirection: 'horizontal' },
          ],
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    const cmd = buildGroupLaunchCommand(group, profiles);
    const titleIdx = cmd.args.indexOf('--title');
    expect(titleIdx).toBeGreaterThan(-1);
    expect(cmd.args[titleIdx + 1]).toBe('Root Shell');
    expect(cmd.args).toContain('--suppressApplicationTitle');
  });

  it('skips profiles not found in the profiles list', () => {
    const profiles = [makeProfile({ id: 'p1', wtGuid: 'g1', name: 'Shell' })];
    const group: SessionGroup = {
      id: 'grp',
      name: 'Test Group',
      tabs: [
        { panes: [{ profileId: 'missing-id' }] },
      ],
      createdAt: now,
      updatedAt: now,
    };
    const cmd = buildGroupLaunchCommand(group, profiles);
    expect(cmd.args.length).toBe(0);
  });
});
