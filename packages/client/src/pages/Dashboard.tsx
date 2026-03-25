import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../api/client';

export default function Dashboard() {
  const queryClient = useQueryClient();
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
  });

  const launchGroup = useMutation({
    mutationFn: api.launchGroup,
  });

  const deleteProfile = useMutation({
    mutationFn: api.deleteProfile,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['profiles'] }),
  });

  const deleteGroup = useMutation({
    mutationFn: api.deleteGroup,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['groups'] }),
  });

  if (loadingProfiles || loadingGroups) {
    return <div className="text-surface-400">Loading...</div>;
  }

  return (
    <div className="space-y-10">
      {/* Profiles Section */}
      <section>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold">Profiles</h2>
          <div className="flex items-center gap-3">
            <span className="text-sm text-surface-400">{profiles.length} profiles</span>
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
            <p className="mb-2">No profiles yet</p>
            <p className="text-sm">Import profiles from Windows Terminal to get started</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {profiles.map((profile: any) => (
              <div
                key={profile.id}
                className="bg-surface-900 border border-surface-800 rounded-xl p-5 hover:border-surface-600 transition-colors group"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{profile.icon || '⬛'}</span>
                    <div>
                      <h3 className="font-medium">{profile.name}</h3>
                      {profile.startingDirectory && (
                        <p className="text-xs text-surface-400 mt-0.5 font-mono">
                          {profile.startingDirectory}
                        </p>
                      )}
                    </div>
                  </div>
                  {profile.tabColor && (
                    <div
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: profile.tabColor }}
                    />
                  )}
                </div>

                {profile.colorScheme && (
                  <p className="text-xs text-surface-500 mb-3">Scheme: {profile.colorScheme}</p>
                )}

                {profile.tags && profile.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-3">
                    {profile.tags.map((tag: string) => (
                      <span key={tag} className="text-xs px-2 py-0.5 bg-surface-800 text-surface-400 rounded-full">
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex gap-2 mt-auto opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => launchProfile.mutate(profile.id)}
                    className="flex-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-sm rounded-lg font-medium transition-colors"
                  >
                    Launch
                  </button>
                  <Link
                    to={`/profiles/${profile.id}/edit`}
                    className="px-3 py-1.5 bg-surface-800 hover:bg-surface-700 text-sm rounded-lg transition-colors text-center"
                  >
                    Edit
                  </Link>
                  <button
                    onClick={() => {
                      if (confirm(`Delete "${profile.name}"?`)) {
                        deleteProfile.mutate(profile.id);
                      }
                    }}
                    className="px-3 py-1.5 bg-surface-800 hover:bg-red-900/50 hover:text-red-400 text-sm rounded-lg transition-colors"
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
            <span className="text-sm text-surface-400">{groups.length} groups</span>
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
            <p className="mb-2">No session groups yet</p>
            <p className="text-sm">Create groups to launch multiple tabs at once</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {groups.map((group: any) => (
              <div
                key={group.id}
                className="bg-surface-900 border border-surface-800 rounded-xl p-5 hover:border-surface-600 transition-colors group"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{group.icon || '📁'}</span>
                    <div>
                      <h3 className="font-medium">{group.name}</h3>
                      <p className="text-xs text-surface-400 mt-0.5">
                        {group.tabs?.length || 0} tabs
                      </p>
                    </div>
                  </div>
                  {group.color && (
                    <div
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: group.color }}
                    />
                  )}
                </div>

                <div className="flex gap-2 mt-auto opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => launchGroup.mutate(group.id)}
                    className="flex-1 px-3 py-1.5 bg-green-600 hover:bg-green-500 text-sm rounded-lg font-medium transition-colors"
                  >
                    Launch
                  </button>
                  <Link
                    to={`/groups/${group.id}/edit`}
                    className="px-3 py-1.5 bg-surface-800 hover:bg-surface-700 text-sm rounded-lg transition-colors text-center"
                  >
                    Edit
                  </Link>
                  <button
                    onClick={() => {
                      if (confirm(`Delete group "${group.name}"?`)) {
                        deleteGroup.mutate(group.id);
                      }
                    }}
                    className="px-3 py-1.5 bg-surface-800 hover:bg-red-900/50 hover:text-red-400 text-sm rounded-lg transition-colors"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
