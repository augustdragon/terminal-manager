import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../api/client';

type Toast = { message: string; type: 'success' | 'error'; id: number };

let toastId = 0;

export default function Dashboard() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = useCallback((message: string, type: 'success' | 'error', duration = 3000) => {
    const id = ++toastId;
    setToasts((prev) => [...prev, { message, type, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  }, []);

  const { data: profiles = [], isLoading: loadingProfiles } = useQuery({
    queryKey: ['profiles'],
    queryFn: api.getProfiles,
  });

  const { data: groups = [], isLoading: loadingGroups } = useQuery({
    queryKey: ['groups'],
    queryFn: api.getGroups,
  });

  const launchProfile = useMutation({
    mutationFn: api.launchProfile,
    onSuccess: () => showToast('Launched!', 'success', 2000),
    onError: (err: Error) => showToast(err.message, 'error'),
  });

  const launchGroup = useMutation({
    mutationFn: api.launchGroup,
    onSuccess: () => showToast('Launched!', 'success', 2000),
    onError: (err: Error) => showToast(err.message, 'error'),
  });

  const deleteProfile = useMutation({
    mutationFn: api.deleteProfile,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['profiles'] }),
  });

  const deleteGroup = useMutation({
    mutationFn: api.deleteGroup,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['groups'] }),
  });

  // Build a profile lookup for group tab resolution
  const profileMap = new Map<string, string>();
  profiles.forEach((p: any) => {
    profileMap.set(p.id, p.name);
  });

  const matchesSearch = (item: any): boolean => {
    if (!search) return true;
    const q = search.toLowerCase();
    const name = (item.name || '').toLowerCase();
    const tags = (item.tags || []).join(' ').toLowerCase();
    return name.includes(q) || tags.includes(q);
  };

  const filteredProfiles = profiles.filter(matchesSearch);
  const filteredGroups = groups.filter(matchesSearch);

  if (loadingProfiles || loadingGroups) {
    return <div className="text-surface-400">Loading...</div>;
  }

  return (
    <div className="space-y-8">
      {/* Toast container */}
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`px-4 py-2 rounded-lg text-sm font-medium shadow-lg animate-fade-in ${
              toast.type === 'success'
                ? 'bg-green-600 text-white'
                : 'bg-red-600 text-white'
            }`}
          >
            {toast.message}
          </div>
        ))}
      </div>

      {/* Search bar */}
      <div className="relative">
        <input
          type="text"
          placeholder="Search profiles and groups by name or tag..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full bg-surface-900 border border-surface-700 rounded-lg px-4 py-2.5 text-sm text-white placeholder-surface-500 focus:outline-none focus:border-blue-500 transition-colors"
        />
        {search && (
          <button
            onClick={() => setSearch('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-surface-500 hover:text-white text-sm"
          >
            Clear
          </button>
        )}
      </div>

      {/* Profiles Section */}
      <section>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold">Profiles</h2>
          <div className="flex items-center gap-3">
            <span className="text-sm text-surface-400">{filteredProfiles.length} profiles</span>
            <Link
              to="/profiles/new"
              className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-sm rounded-lg font-medium transition-colors"
            >
              + New Profile
            </Link>
          </div>
        </div>

        {profiles.length === 0 ? (
          <div className="text-center py-12 text-surface-500 border border-dashed border-surface-700 rounded-xl">
            <p className="mb-2">No profiles yet.</p>
            <p className="text-sm">
              <Link to="/import" className="text-blue-400 hover:underline">Import from Windows Terminal</Link>
              {' or '}
              <Link to="/profiles/new" className="text-blue-400 hover:underline">create a new one</Link>.
            </p>
          </div>
        ) : filteredProfiles.length === 0 ? (
          <div className="text-center py-8 text-surface-500">
            <p className="text-sm">No profiles match "{search}"</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {filteredProfiles.map((profile: any) => (
              <div
                key={profile.id}
                className="bg-surface-900 border border-surface-800 rounded-lg px-4 py-3 hover:border-surface-600 transition-colors group"
                style={profile.tabColor ? { borderLeftWidth: '3px', borderLeftColor: profile.tabColor } : undefined}
              >
                <div className="flex items-center gap-2.5 mb-1.5">
                  <span className="text-lg shrink-0">{profile.icon || '\u2B1B'}</span>
                  <h3 className="font-medium text-sm truncate">{profile.name}</h3>
                  {profile.wtGuid && (
                    <span className="w-1.5 h-1.5 rounded-full bg-green-500 shrink-0 ml-auto" title="Synced to WT" />
                  )}
                </div>

                {(profile.startingDirectory || profile.colorScheme || profile.startupCommand) && (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mb-1.5">
                    {profile.startingDirectory && (
                      <span className="text-xs text-surface-400 font-mono truncate" title={profile.startingDirectory}>
                        {profile.startingDirectory.replace(/^.*[/\\]/, '')}
                      </span>
                    )}
                    {profile.colorScheme && (
                      <span className="text-xs px-1.5 py-0 bg-surface-800 text-surface-500 rounded">
                        {profile.colorScheme}
                      </span>
                    )}
                    {profile.startupCommand && (
                      <span className="text-xs text-surface-500 font-mono truncate" title={profile.startupCommand}>
                        $ {profile.startupCommand}
                      </span>
                    )}
                  </div>
                )}

                {profile.tags && profile.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-1.5">
                    {profile.tags.map((tag: string) => (
                      <span key={tag} className="text-xs px-1.5 bg-surface-800 text-surface-500 rounded">
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => launchProfile.mutate(profile.id)}
                    className="flex-1 px-2 py-1 bg-blue-600 hover:bg-blue-500 text-xs rounded font-medium transition-colors"
                  >
                    Launch
                  </button>
                  <Link
                    to={`/profiles/${profile.id}/edit`}
                    className="px-2 py-1 bg-surface-800 hover:bg-surface-700 text-xs rounded transition-colors text-center"
                  >
                    Edit
                  </Link>
                  <button
                    onClick={() => {
                      if (confirm(`Delete "${profile.name}"?`)) {
                        deleteProfile.mutate(profile.id);
                      }
                    }}
                    className="px-2 py-1 bg-surface-800 hover:bg-red-900/50 hover:text-red-400 text-xs rounded transition-colors"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Groups Section */}
      <section>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold">Session Groups</h2>
          <div className="flex items-center gap-3">
            <span className="text-sm text-surface-400">{filteredGroups.length} groups</span>
            <Link
              to="/groups/new"
              className="px-4 py-1.5 bg-green-600 hover:bg-green-500 text-sm rounded-lg font-medium transition-colors"
            >
              + New Group
            </Link>
          </div>
        </div>

        {groups.length === 0 ? (
          <div className="text-center py-12 text-surface-500 border border-dashed border-surface-700 rounded-xl">
            <p className="mb-2">No session groups yet.</p>
            <p className="text-sm">
              <Link to="/groups/new" className="text-blue-400 hover:underline">Create one</Link>
              {' to launch multiple tabs at once.'}
            </p>
          </div>
        ) : filteredGroups.length === 0 ? (
          <div className="text-center py-8 text-surface-500">
            <p className="text-sm">No groups match "{search}"</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {filteredGroups.map((group: any) => {
              const tabNames = (group.tabs || []).map((tab: any) => {
                const firstName = profileMap.get(tab.panes?.[0]?.profileId) || '?';
                return tab.panes?.length > 1 ? `${firstName}+${tab.panes.length - 1}` : firstName;
              });
              const totalTabs = tabNames.length;

              return (
                <div
                  key={group.id}
                  className="bg-surface-900 border border-surface-800 rounded-lg px-4 py-3 hover:border-surface-600 transition-colors group"
                  style={group.color ? { borderLeftWidth: '3px', borderLeftColor: group.color } : undefined}
                >
                  <div className="flex items-center gap-2.5 mb-1.5">
                    <span className="text-lg shrink-0">{group.icon || '\uD83D\uDCC1'}</span>
                    <h3 className="font-medium text-sm truncate">{group.name}</h3>
                    <span className="text-xs text-surface-500 shrink-0 ml-auto">
                      {totalTabs} tab{totalTabs !== 1 ? 's' : ''}
                    </span>
                  </div>

                  <p className="text-xs text-surface-500 truncate mb-1.5" title={tabNames.join(' → ')}>
                    {tabNames.join(' → ')}
                  </p>

                  <div className="flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => launchGroup.mutate(group.id)}
                      className="flex-1 px-2 py-1 bg-green-600 hover:bg-green-500 text-xs rounded font-medium transition-colors"
                    >
                      Launch
                    </button>
                    <Link
                      to={`/groups/${group.id}/edit`}
                      className="px-2 py-1 bg-surface-800 hover:bg-surface-700 text-xs rounded transition-colors text-center"
                    >
                      Edit
                    </Link>
                    <button
                      onClick={() => {
                        if (confirm(`Delete group "${group.name}"?`)) {
                          deleteGroup.mutate(group.id);
                        }
                      }}
                      className="px-2 py-1 bg-surface-800 hover:bg-red-900/50 hover:text-red-400 text-xs rounded transition-colors"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
