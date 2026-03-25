import { useState } from 'react';
import { api } from '../api/client';

interface BrowseButtonProps {
  type: 'directory' | 'file';
  onSelect: (path: string) => void;
  initialDirectory?: string;
  filter?: string;
  title?: string;
}

export default function BrowseButton({ type, onSelect, initialDirectory, filter, title }: BrowseButtonProps) {
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    setLoading(true);
    try {
      const result = type === 'directory'
        ? await api.browseDirectory(initialDirectory)
        : await api.browseFile({ initialDirectory, filter, title });
      if (result.path) {
        onSelect(result.path);
      }
    } catch {
      // Dialog was cancelled or failed — do nothing
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={loading}
      className="px-3 py-2 bg-surface-700 hover:bg-surface-600 disabled:bg-surface-800 disabled:text-surface-500 text-sm rounded-lg transition-colors shrink-0"
    >
      {loading ? '...' : 'Browse'}
    </button>
  );
}
