import { existsSync, readdirSync, readFileSync, watch } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';

function readDotEnvFile(filePath) {
  if (!existsSync(filePath)) return {};

  const parsed = {};
  const content = readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) continue;

    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    parsed[key] = value;
  }

  return parsed;
}

function resolveVaultRoot({ cliVault, envFilePath }) {
  const dotEnv = readDotEnvFile(envFilePath);
  const rawVaultPath =
    firstNonEmpty(
      cliVault,
      process.env.PREVIEW_VAULT_PATH,
      dotEnv.PREVIEW_VAULT_PATH,
      process.env.TEST_VAULT_PATH,
      dotEnv.TEST_VAULT_PATH,
    ) ?? '';

  const expanded = expandHomePath(rawVaultPath);
  const vaultRootDir = expanded ? path.resolve(expanded) : null;
  const hasValidVault = Boolean(vaultRootDir && existsSync(vaultRootDir));

  return { vaultRootDir, hasValidVault, rawVaultPath };
}

function checkDirectoryReadable(dirPath) {
  try {
    readdirSync(dirPath);
    return null;
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
    const message = error instanceof Error ? error.message : String(error);
    if (code === 'EPERM' || code === 'EACCES') {
      return `Permission denied (${code}) reading "${dirPath}". On macOS, grant this terminal app Files & Folders / Full Disk Access for CloudStorage, or pass --vault with a readable folder.`;
    }
    return `Unable to read "${dirPath}": ${message}`;
  }
}

function pickDefaultFolder(folders, rootLabel) {
  const exactRootWithRoadmaps = folders.find(
    option => option.path === rootLabel && option.roadmapCount > 0,
  );
  if (exactRootWithRoadmaps) return exactRootWithRoadmaps;

  const bestRoadmapFolder = folders
    .filter(option => option.roadmapCount > 0)
    .toSorted((a, b) => b.roadmapCount - a.roadmapCount)[0];
  if (bestRoadmapFolder) return bestRoadmapFolder;

  return folders[0] ?? null;
}

function watchEnvFile(envFilePath, onChange) {
  const dir = path.dirname(envFilePath);
  const filename = path.basename(envFilePath);
  let debounceTimer = null;

  try {
    return watch(dir, (_eventType, changedName) => {
      if (changedName && changedName.toString() !== filename) return;
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => onChange(), 120);
    });
  } catch {
    return null;
  }
}

function firstNonEmpty(...values) {
  for (const value of values) {
    if (typeof value === 'string' && value.trim().length > 0) {
      return value.trim();
    }
  }

  return null;
}

function expandHomePath(rawPath) {
  if (!rawPath) return '';
  if (rawPath === '~') return os.homedir();
  if (rawPath.startsWith('~/')) return path.join(os.homedir(), rawPath.slice(2));

  return rawPath;
}

export { checkDirectoryReadable, pickDefaultFolder, readDotEnvFile, resolveVaultRoot, watchEnvFile };
