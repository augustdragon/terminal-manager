import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { api } from '../api/client';

export default function Settings() {
  const { data: health, isLoading } = useQuery({
    queryKey: ['health'],
    queryFn: api.health,
  });

  const [syncResult, setSyncResult] = useState<{ ok: boolean; message: string } | null>(null);

  const syncAll = useMutation({
    mutationFn: api.syncAll,
    onSuccess: (data) => {
      setSyncResult({ ok: true, message: data?.message || 'Sync completed successfully.' });
    },
    onError: (err: Error) => {
      setSyncResult({ ok: false, message: err.message });
    },
  });

  if (isLoading) {
    return <div className="text-surface-400">Loading...</div>;
  }

  return (
    <div className="max-w-2xl space-y-8">
      <h2 className="text-lg font-semibold">Settings</h2>

      {/* Info section */}
      <div className="bg-surface-900 border border-surface-800 rounded-xl p-6 space-y-4">
        <div>
          <label className="text-xs text-surface-500 uppercase tracking-wider">App Version</label>
          <p className="text-sm text-surface-200 mt-1">0.1.0</p>
        </div>

        <div>
          <label className="text-xs text-surface-500 uppercase tracking-wider">Server Port</label>
          <p className="text-sm text-surface-200 mt-1 font-mono">{health?.port || 'Unknown'}</p>
        </div>

        <div>
          <label className="text-xs text-surface-500 uppercase tracking-wider">WT Settings Path</label>
          <p className="text-sm text-surface-200 mt-1 font-mono break-all">
            {health?.wtSettingsPath || 'Not detected'}
          </p>
        </div>

        <div>
          <label className="text-xs text-surface-500 uppercase tracking-wider">Backup Before Sync</label>
          <p className="text-sm text-surface-200 mt-1">
            {health?.backupBeforeSync ? (
              <span className="text-green-400">Enabled</span>
            ) : (
              <span className="text-surface-400">Disabled</span>
            )}
          </p>
        </div>
      </div>

      {/* Sync section */}
      <div className="bg-surface-900 border border-surface-800 rounded-xl p-6 space-y-4">
        <div>
          <h3 className="font-medium mb-1">Sync to Windows Terminal</h3>
          <p className="text-sm text-surface-400">
            Write all managed profiles into your Windows Terminal settings.json file.
          </p>
        </div>

        <button
          onClick={() => {
            setSyncResult(null);
            syncAll.mutate();
          }}
          disabled={syncAll.isPending}
          className="px-5 py-2 bg-purple-600 hover:bg-purple-500 disabled:bg-purple-800 disabled:text-surface-400 text-sm rounded-lg font-medium transition-colors"
        >
          {syncAll.isPending ? 'Syncing...' : 'Sync All Profiles'}
        </button>

        {syncResult && (
          <div
            className={`text-sm px-4 py-2 rounded-lg ${
              syncResult.ok
                ? 'bg-green-900/30 text-green-400 border border-green-800'
                : 'bg-red-900/30 text-red-400 border border-red-800'
            }`}
          >
            {syncResult.message}
          </div>
        )}
      </div>
    </div>
  );
}
