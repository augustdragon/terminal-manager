import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';

interface WTProfileRow {
  guid: string;
  name: string;
  commandline?: string;
  startingDirectory?: string;
  icon?: string;
  source?: string;
  hidden?: boolean;
  alreadyImported: boolean;
}

export default function ImportPage() {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const { data: wtProfiles = [], isLoading } = useQuery<WTProfileRow[]>({
    queryKey: ['wt-profiles'],
    queryFn: api.getWTProfiles,
  });

  const importMutation = useMutation({
    mutationFn: (guids: string[]) => api.importWTProfiles(guids),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wt-profiles'] });
      queryClient.invalidateQueries({ queryKey: ['profiles'] });
      setSelected(new Set());
    },
  });

  const toggleSelect = (guid: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(guid)) next.delete(guid);
      else next.add(guid);
      return next;
    });
  };

  const selectAllAvailable = () => {
    const available = wtProfiles
      .filter((p) => !p.alreadyImported && !p.hidden)
      .map((p) => p.guid);
    setSelected(new Set(available));
  };

  const handleImport = () => {
    if (selected.size > 0) {
      importMutation.mutate(Array.from(selected));
    }
  };

  if (isLoading) {
    return <div className="text-surface-400">Reading Windows Terminal settings...</div>;
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-lg font-semibold">Import from Windows Terminal</h2>
          <p className="text-sm text-surface-400 mt-1">
            Select profiles to import into Terminal Manager
          </p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={selectAllAvailable}
            className="px-4 py-2 text-sm bg-surface-800 hover:bg-surface-700 rounded-lg transition-colors"
          >
            Select All Available
          </button>
          <button
            onClick={handleImport}
            disabled={selected.size === 0 || importMutation.isPending}
            className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg font-medium transition-colors"
          >
            {importMutation.isPending
              ? 'Importing...'
              : `Import ${selected.size} Profile${selected.size !== 1 ? 's' : ''}`}
          </button>
        </div>
      </div>

      {importMutation.isSuccess && (
        <div className="mb-6 p-4 bg-green-900/30 border border-green-800 rounded-lg text-green-300 text-sm">
          Successfully imported {importMutation.data.imported.length} profile(s)
        </div>
      )}

      <div className="bg-surface-900 border border-surface-800 rounded-xl overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-surface-800 text-left text-sm text-surface-400">
              <th className="p-4 w-12"></th>
              <th className="p-4">Name</th>
              <th className="p-4">Shell</th>
              <th className="p-4">Directory</th>
              <th className="p-4">Source</th>
              <th className="p-4 w-24">Status</th>
            </tr>
          </thead>
          <tbody>
            {wtProfiles.map((profile) => (
              <tr
                key={profile.guid}
                className={`border-b border-surface-800/50 hover:bg-surface-800/30 transition-colors ${
                  profile.hidden ? 'opacity-40' : ''
                }`}
              >
                <td className="p-4">
                  <input
                    type="checkbox"
                    checked={selected.has(profile.guid)}
                    onChange={() => toggleSelect(profile.guid)}
                    disabled={profile.alreadyImported}
                    className="rounded border-surface-600 bg-surface-800 text-blue-500 focus:ring-blue-500 focus:ring-offset-0"
                  />
                </td>
                <td className="p-4 font-medium">{profile.name}</td>
                <td className="p-4 text-sm text-surface-400 font-mono max-w-xs truncate">
                  {profile.commandline || '(dynamic)'}
                </td>
                <td className="p-4 text-sm text-surface-400 font-mono max-w-xs truncate">
                  {profile.startingDirectory || '-'}
                </td>
                <td className="p-4 text-sm text-surface-400">
                  {profile.source || 'manual'}
                </td>
                <td className="p-4">
                  {profile.alreadyImported ? (
                    <span className="text-xs px-2 py-1 bg-green-900/30 text-green-400 rounded-full">
                      Imported
                    </span>
                  ) : profile.hidden ? (
                    <span className="text-xs px-2 py-1 bg-surface-800 text-surface-500 rounded-full">
                      Hidden
                    </span>
                  ) : (
                    <span className="text-xs px-2 py-1 bg-surface-800 text-surface-300 rounded-full">
                      Available
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
