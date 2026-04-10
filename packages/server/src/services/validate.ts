import fs from 'fs/promises';
import { execFile } from 'child_process';
import { promisify } from 'util';
import type { TMProfile } from '@terminal-manager/shared';

const execFileAsync = promisify(execFile);

export interface ValidationResult {
  valid: boolean;
  issues: string[];
}

/** Expand Windows environment variables like %SystemRoot% */
function expandEnvVars(p: string): string {
  return p.replace(/%([^%]+)%/g, (_, name) => process.env[name] || `%${name}%`);
}

/** Check if a path exists on disk (expands env vars first) */
async function pathExists(p: string): Promise<boolean> {
  try {
    await fs.access(expandEnvVars(p));
    return true;
  } catch {
    return false;
  }
}

/** Check if a shell executable is findable via where.exe (Windows PATH lookup) */
async function shellExists(commandline: string): Promise<boolean> {
  // Extract the executable name (first token, strip quotes)
  const exe = expandEnvVars(commandline.split(/\s+/)[0].replace(/"/g, ''));
  // Check as absolute path first
  try {
    await fs.access(exe);
    return true;
  } catch {}
  // Check on PATH
  try {
    await execFileAsync('where.exe', [exe], { timeout: 5000 });
    return true;
  } catch {
    return false;
  }
}

/** Check if a string looks like a file path (vs emoji, URL, or WT built-in) */
function looksLikeFilePath(value: string): boolean {
  return /[/\\]/.test(value) && /\.\w{1,5}$/.test(value);
}

export async function validateProfile(profile: TMProfile): Promise<ValidationResult> {
  const issues: string[] = [];

  if (profile.startingDirectory) {
    if (!(await pathExists(profile.startingDirectory))) {
      issues.push(`Starting directory not found: ${profile.startingDirectory}`);
    }
  }

  if (profile.commandline) {
    if (!(await shellExists(profile.commandline))) {
      issues.push(`Shell not found on PATH: ${profile.commandline}`);
    }
  }

  if (profile.icon && looksLikeFilePath(profile.icon)) {
    if (!(await pathExists(profile.icon))) {
      issues.push(`Icon file not found: ${profile.icon}`);
    }
  }

  return { valid: issues.length === 0, issues };
}
