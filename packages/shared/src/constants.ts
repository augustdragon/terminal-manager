import path from 'path';

/** Windows Terminal settings.json paths for different install methods */
export const WT_SETTINGS_PATHS = {
  store: path.join(
    process.env.LOCALAPPDATA || '',
    'Packages',
    'Microsoft.WindowsTerminal_8wekyb3d8bbwe',
    'LocalState',
    'settings.json'
  ),
  standalone: path.join(
    process.env.LOCALAPPDATA || '',
    'Microsoft',
    'Windows Terminal',
    'settings.json'
  ),
};

/** Default server port */
export const DEFAULT_PORT = 3099;

/** Default config schema version */
export const CONFIG_VERSION = 1;

/** Maximum backups to keep when syncing to WT */
export const MAX_BACKUPS = 5;
