import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import ToggleField from '../components/ToggleField';

interface WTProfileRow {
  guid: string;
  name: string;
  commandline?: string;
  startingDirectory?: string;
  source?: string;
  hidden?: boolean;
}

export default function Settings() {
  const queryClient = useQueryClient();

  const { data: health } = useQuery({ queryKey: ['health'], queryFn: api.health });
  const { data: syncStatus } = useQuery({ queryKey: ['syncStatus'], queryFn: api.getSyncStatus });
  const { data: wtProfiles = [], isLoading: loadingWT } = useQuery<WTProfileRow[]>({
    queryKey: ['wt-profiles'],
    queryFn: api.getWTProfiles,
  });

  const { data: startupStatus } = useQuery({
    queryKey: ['startup'],
    queryFn: api.getStartupStatus,
  });

  const startupMutation = useMutation({
    mutationFn: (enabled: boolean) => api.setStartup(enabled),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['startup'] }),
  });

  // Import state
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [importResult, setImportResult] = useState<string | null>(null);

  const importMutation = useMutation({
    mutationFn: (guids: string[]) => api.importWTProfiles(guids),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['wt-profiles'] });
      queryClient.invalidateQueries({ queryKey: ['profiles'] });
      queryClient.invalidateQueries({ queryKey: ['syncStatus'] });
      setSelected(new Set());
      setImportResult(`Imported ${data.imported.length} profile(s)`);
    },
  });

  // Push state
  const [pushResult, setPushResult] = useState<{ ok: boolean; message: string } | null>(null);

  const pushMutation = useMutation({
    mutationFn: api.syncAll,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['syncStatus'] });
      setPushResult({ ok: true, message: `Pushed ${data.synced} profile(s) to Windows Terminal` });
    },
    onError: (err: Error) => {
      setPushResult({ ok: false, message: err.message });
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

  const selectAll = () => {
    setSelected(new Set(wtProfiles.filter((p) => !p.hidden).map((p) => p.guid)));
  };

  return (
    <div className="max-w-3xl space-y-10">
      <h2 className="text-lg font-semibold">Settings</h2>

      {/* ── About ── */}
      <section className="bg-surface-900 border border-surface-800 rounded-xl p-6 space-y-4">
        <h3 className="text-sm font-semibold text-surface-300 uppercase tracking-wider">About</h3>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-surface-500">Version</span>
            <p className="text-surface-200 mt-0.5">0.1.0</p>
          </div>
          <div>
            <span className="text-surface-500">Server</span>
            <p className="text-surface-200 mt-0.5 font-mono">localhost:{health?.port || '3099'}</p>
          </div>
          <div className="col-span-2">
            <span className="text-surface-500">Terminal Manager Data</span>
            <p className="text-surface-200 mt-0.5 font-mono text-xs break-all">
              {health?.configPath || 'Unknown'}
            </p>
          </div>
          <div className="col-span-2">
            <span className="text-surface-500">Windows Terminal Settings</span>
            <p className="text-surface-200 mt-0.5 font-mono text-xs break-all">
              {health?.wtSettingsPath || 'Not detected'}
            </p>
          </div>
        </div>
        {syncStatus && (
          <div className="flex gap-4 text-sm pt-2 border-t border-surface-800">
            <span className="text-surface-500">{syncStatus.totalProfiles} profiles</span>
            <span className="text-green-400">{syncStatus.inSync} synced</span>
            {syncStatus.drifted > 0 && <span className="text-yellow-400">{syncStatus.drifted} drifted</span>}
            {syncStatus.notInWT > 0 && <span className="text-red-400">{syncStatus.notInWT} missing from WT</span>}
          </div>
        )}
      </section>

      {/* ── Startup ── */}
      <section className="bg-surface-900 border border-surface-800 rounded-xl p-6 space-y-4">
        <h3 className="text-sm font-semibold text-surface-300 uppercase tracking-wider">Startup</h3>
        <ToggleField
          label="Run on Windows login"
          value={startupStatus?.enabled}
          onChange={(enabled) => startupMutation.mutate(enabled ?? false)}
          helpText="Automatically start Terminal Manager server when you log in to Windows"
        />
        {startupMutation.isError && (
          <div className="text-sm px-4 py-2 bg-red-900/30 text-red-400 border border-red-800 rounded-lg">
            {(startupMutation.error as Error).message}
          </div>
        )}
      </section>

      {/* ── Import from Windows Terminal ── */}
      <section className="bg-surface-900 border border-surface-800 rounded-xl p-6 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-surface-300 uppercase tracking-wider">Import from Windows Terminal</h3>
          <p className="text-sm text-surface-500 mt-2">
            Pull existing profiles from your Windows Terminal settings into Terminal Manager.
            This copies the profile configuration — it does not modify or remove anything in
            Windows Terminal. Profiles you've already imported or created in Terminal Manager
            are excluded from this list.
          </p>
        </div>

        {loadingWT ? (
          <p className="text-sm text-surface-400">Reading Windows Terminal settings...</p>
        ) : wtProfiles.length === 0 ? (
          <div className="text-center py-6 text-surface-500 border border-dashed border-surface-700 rounded-lg">
            <p className="text-sm">All Windows Terminal profiles are already in Terminal Manager.</p>
          </div>
        ) : (
          <>
            <div className="bg-surface-800 border border-surface-700 rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-surface-700 text-left text-surface-400">
                    <th className="p-3 w-10"></th>
                    <th className="p-3">Name</th>
                    <th className="p-3">Shell</th>
                    <th className="p-3">Source</th>
                  </tr>
                </thead>
                <tbody>
                  {wtProfiles.map((p) => (
                    <tr
                      key={p.guid}
                      className={`border-b border-surface-700/50 hover:bg-surface-700/30 ${p.hidden ? 'opacity-40' : ''}`}
                    >
                      <td className="p-3">
                        <input
                          type="checkbox"
                          checked={selected.has(p.guid)}
                          onChange={() => toggleSelect(p.guid)}
                          className="rounded border-surface-600 bg-surface-800"
                        />
                      </td>
                      <td className="p-3 font-medium">{p.name}</td>
                      <td className="p-3 text-surface-400 font-mono truncate max-w-xs">
                        {p.commandline || '(dynamic)'}
                      </td>
                      <td className="p-3 text-surface-400">{p.source || 'manual'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={selectAll}
                className="px-4 py-2 text-sm bg-surface-800 hover:bg-surface-700 rounded-lg transition-colors"
              >
                Select All
              </button>
              <button
                onClick={() => { setImportResult(null); importMutation.mutate(Array.from(selected)); }}
                disabled={selected.size === 0 || importMutation.isPending}
                className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg font-medium transition-colors"
              >
                {importMutation.isPending ? 'Importing...' : `Import ${selected.size} Profile${selected.size !== 1 ? 's' : ''}`}
              </button>
            </div>

            {importResult && (
              <div className="text-sm px-4 py-2 bg-green-900/30 text-green-400 border border-green-800 rounded-lg">
                {importResult}
              </div>
            )}
          </>
        )}
      </section>

      {/* ── Push to Windows Terminal ── */}
      <section className="bg-surface-900 border border-surface-800 rounded-xl p-6 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-surface-300 uppercase tracking-wider">Push to Windows Terminal</h3>
          <p className="text-sm text-surface-500 mt-2">
            Write all Terminal Manager profiles into your Windows Terminal <code className="text-surface-400">settings.json</code>.
            This creates or updates WT profiles to match your Terminal Manager configuration.
            A backup is saved before each push. Profiles that already exist in WT (matched by GUID)
            are updated in place — no duplicates are created.
          </p>
          <p className="text-sm text-yellow-500/80 mt-2">
            Note: This overwrites WT profile settings with Terminal Manager values. If you've
            manually edited a profile in WT's settings.json, those changes will be replaced
            for fields that Terminal Manager manages (name, shell, directory, colors, font, opacity, background).
          </p>
        </div>

        <div className="flex items-center gap-4">
          <button
            onClick={() => { setPushResult(null); pushMutation.mutate(); }}
            disabled={pushMutation.isPending}
            className="px-5 py-2 bg-purple-600 hover:bg-purple-500 disabled:bg-purple-800 disabled:text-surface-400 text-sm rounded-lg font-medium transition-colors"
          >
            {pushMutation.isPending ? 'Pushing...' : 'Push All Profiles to WT'}
          </button>
          <span className="text-xs text-surface-500">
            Backup: {health?.backupBeforeSync !== false ? 'enabled (last 5 kept)' : 'disabled'}
          </span>
        </div>

        {pushResult && (
          <div className={`text-sm px-4 py-2 rounded-lg ${
            pushResult.ok
              ? 'bg-green-900/30 text-green-400 border border-green-800'
              : 'bg-red-900/30 text-red-400 border border-red-800'
          }`}>
            {pushResult.message}
          </div>
        )}

        {syncStatus && syncStatus.details.length > 0 && (
          <details className="text-sm">
            <summary className="text-surface-400 cursor-pointer hover:text-surface-300">
              Sync status details ({syncStatus.details.length} profiles)
            </summary>
            <div className="mt-2 space-y-1">
              {syncStatus.details.map((d: any) => (
                <div key={d.profileName} className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${
                    d.status === 'in_sync' ? 'bg-green-500' :
                    d.status === 'drifted' ? 'bg-yellow-500' : 'bg-red-500'
                  }`} />
                  <span className="text-surface-300">{d.profileName}</span>
                  {d.driftedFields && (
                    <span className="text-surface-500 text-xs">({d.driftedFields.join(', ')})</span>
                  )}
                </div>
              ))}
            </div>
          </details>
        )}
      </section>

      {/* ── Export / Import Config ── */}
      <section className="bg-surface-900 border border-surface-800 rounded-xl p-6 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-surface-300 uppercase tracking-wider">Export / Import Configuration</h3>
          <p className="text-sm text-surface-500 mt-2">
            Export your Terminal Manager profiles and session groups as a portable JSON file.
            Use this to back up your configuration or transfer it to another machine.
            The export does not include Windows Terminal settings — only Terminal Manager data.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={async () => {
              try {
                const data = await api.exportConfig();
                const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'terminal-manager-config.json';
                a.click();
                URL.revokeObjectURL(url);
              } catch {
                // silently fail — browser will show download
              }
            }}
            className="px-5 py-2 bg-surface-700 hover:bg-surface-600 text-sm rounded-lg font-medium transition-colors"
          >
            Export Config
          </button>

          <label className="px-5 py-2 bg-surface-700 hover:bg-surface-600 text-sm rounded-lg font-medium transition-colors cursor-pointer">
            Import Config
            <input
              type="file"
              accept=".json"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try {
                  const text = await file.text();
                  const data = JSON.parse(text);
                  const result = await api.importConfig(data);
                  setImportResult(`Imported ${result.importedProfiles} profile(s) and ${result.importedGroups} group(s)`);
                  queryClient.invalidateQueries({ queryKey: ['profiles'] });
                  queryClient.invalidateQueries({ queryKey: ['groups'] });
                } catch (err) {
                  setImportResult(`Import failed: ${(err as Error).message}`);
                }
                e.target.value = '';
              }}
            />
          </label>
        </div>

        <p className="text-sm text-surface-500">
          Importing merges new profiles and groups into your existing configuration.
          Duplicates (matched by ID) are skipped — your existing data is never overwritten.
        </p>
      </section>
    </div>
  );
}
