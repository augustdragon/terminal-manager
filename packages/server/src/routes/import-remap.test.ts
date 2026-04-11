import { describe, it, expect } from 'vitest';

/**
 * Tests for the import remapping logic used in settings.ts POST /import.
 * Extracted here as pure functions to verify the ID remapping algorithm.
 */

function remapImportedGroups(
  profiles: { oldId: string; newId: string }[],
  groups: { id: string; tabs: { panes: { profileId: string }[] }[] }[]
) {
  const profileIdMap = new Map<string, string>();
  for (const p of profiles) {
    profileIdMap.set(p.oldId, p.newId);
  }

  return groups.map((group) => ({
    ...group,
    tabs: group.tabs.map((tab) => ({
      ...tab,
      panes: tab.panes.map((pane) => ({
        ...pane,
        profileId: profileIdMap.get(pane.profileId) || pane.profileId,
      })),
    })),
  }));
}

describe('import ID remapping', () => {
  it('remaps profile IDs in group pane references', () => {
    const profiles = [
      { oldId: 'old-1', newId: 'new-1' },
      { oldId: 'old-2', newId: 'new-2' },
    ];
    const groups = [{
      id: 'grp-1',
      tabs: [{
        panes: [
          { profileId: 'old-1' },
          { profileId: 'old-2' },
        ],
      }],
    }];

    const result = remapImportedGroups(profiles, groups);
    expect(result[0].tabs[0].panes[0].profileId).toBe('new-1');
    expect(result[0].tabs[0].panes[1].profileId).toBe('new-2');
  });

  it('preserves profile IDs not in the map (already existing)', () => {
    const profiles = [{ oldId: 'old-1', newId: 'new-1' }];
    const groups = [{
      id: 'grp-1',
      tabs: [{
        panes: [
          { profileId: 'old-1' },
          { profileId: 'existing-id' },
        ],
      }],
    }];

    const result = remapImportedGroups(profiles, groups);
    expect(result[0].tabs[0].panes[0].profileId).toBe('new-1');
    expect(result[0].tabs[0].panes[1].profileId).toBe('existing-id');
  });

  it('handles groups with multiple tabs', () => {
    const profiles = [{ oldId: 'old-1', newId: 'new-1' }];
    const groups = [{
      id: 'grp-1',
      tabs: [
        { panes: [{ profileId: 'old-1' }] },
        { panes: [{ profileId: 'old-1' }] },
      ],
    }];

    const result = remapImportedGroups(profiles, groups);
    expect(result[0].tabs[0].panes[0].profileId).toBe('new-1');
    expect(result[0].tabs[1].panes[0].profileId).toBe('new-1');
  });

  it('handles empty profiles list', () => {
    const groups = [{
      id: 'grp-1',
      tabs: [{ panes: [{ profileId: 'keep-me' }] }],
    }];

    const result = remapImportedGroups([], groups);
    expect(result[0].tabs[0].panes[0].profileId).toBe('keep-me');
  });
});
