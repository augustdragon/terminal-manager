import { Router } from 'express';
import { execFile } from 'child_process';
import { promisify } from 'util';
import type { Logger } from 'pino';

const execFileAsync = promisify(execFile);

export const browseRouter = Router();

/**
 * Open a native Windows folder picker dialog.
 * Returns { path: string } or { path: null } if cancelled.
 */
browseRouter.post('/directory', async (req, res) => {
  const logger = req.app.locals.logger as Logger;
  const { initialDirectory } = req.body as { initialDirectory?: string };

  try {
    const script = [
      'Add-Type -AssemblyName System.Windows.Forms',
      '$dialog = New-Object System.Windows.Forms.FolderBrowserDialog',
      "$dialog.Description = 'Select a directory'",
      '$dialog.ShowNewFolderButton = $true',
      ...(initialDirectory
        ? [`$dialog.SelectedPath = '${initialDirectory.replace(/'/g, "''")}'`]
        : []),
      '$result = $dialog.ShowDialog()',
      'if ($result -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $dialog.SelectedPath } else { Write-Output "" }',
    ].join('; ');

    const { stdout } = await execFileAsync('powershell.exe', ['-NoProfile', '-Command', script], {
      encoding: 'utf-8',
      timeout: 60000,
      windowsHide: false,
    });

    res.json({ path: stdout.trim() || null });
  } catch (err) {
    logger.error({ err }, 'Browse directory dialog failed');
    res.json({ path: null });
  }
});

/**
 * Open a native Windows file picker dialog.
 * Returns { path: string } or { path: null } if cancelled.
 */
browseRouter.post('/file', async (req, res) => {
  const logger = req.app.locals.logger as Logger;
  const { initialDirectory, filter, title } = req.body as {
    initialDirectory?: string;
    filter?: string;
    title?: string;
  };

  try {
    const filterStr = filter || 'All Files (*.*)|*.*';
    const titleStr = title || 'Select a file';

    const script = [
      'Add-Type -AssemblyName System.Windows.Forms',
      '$dialog = New-Object System.Windows.Forms.OpenFileDialog',
      `$dialog.Title = '${titleStr.replace(/'/g, "''")}'`,
      `$dialog.Filter = '${filterStr.replace(/'/g, "''")}'`,
      ...(initialDirectory
        ? [`$dialog.InitialDirectory = '${initialDirectory.replace(/'/g, "''")}'`]
        : []),
      '$result = $dialog.ShowDialog()',
      'if ($result -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $dialog.FileName } else { Write-Output "" }',
    ].join('; ');

    const { stdout } = await execFileAsync('powershell.exe', ['-NoProfile', '-Command', script], {
      encoding: 'utf-8',
      timeout: 60000,
      windowsHide: false,
    });

    res.json({ path: stdout.trim() || null });
  } catch (err) {
    logger.error({ err }, 'Browse file dialog failed');
    res.json({ path: null });
  }
});
