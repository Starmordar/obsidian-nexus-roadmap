import path from 'node:path';

import { DEFAULT_SETTINGS } from '../../src/config/plugin-config.ts';
import { listFolderOptions, loadNotePreview, loadRoadmap } from '../../src/vault/index.ts';

import { createFsVaultSource } from './create-fs-vault-source.ts';
import { buildIndexHtml, readJsonBody, sendJson, sendText } from './preview-html.mjs';
import {
  checkDirectoryReadable,
  pickDefaultFolder,
  resolveVaultRoot,
} from './resolve-preview-env.mjs';

function createPreviewHandler({ host, port, cliVault, envFilePath, bundler }) {
  async function handleRequest(req, res) {
    const url = new URL(req.url || '/', `http://${host}:${port}`);

    if (req.method === 'GET' && url.pathname === '/') {
      sendText(res, 200, 'text/html; charset=utf-8', buildIndexHtml());
      return;
    }

    if (req.method === 'GET' && url.pathname === '/preview.js') {
      if (bundler.state.error) {
        sendText(res, 500, 'text/plain; charset=utf-8', bundler.state.error);
        return;
      }
      sendText(res, 200, 'application/javascript; charset=utf-8', bundler.state.js);
      return;
    }

    if (req.method === 'GET' && url.pathname === '/preview.css') {
      sendText(res, 200, 'text/css; charset=utf-8', bundler.state.css);
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/events') {
      bundler.registerSseClient(req, res);
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/config') {
      sendJson(res, 200, await buildConfigResponse());
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/roadmap') {
      const body = await readJsonBody(req);
      const settings = { ...DEFAULT_SETTINGS, ...(body?.settings ?? {}) };
      const { vaultRootDir, hasValidVault } = resolveVaultRoot({ cliVault, envFilePath });

      if (!hasValidVault || !vaultRootDir) {
        sendJson(res, 200, {
          data: { topics: [], hiddenTopics: [], sideQuests: [] },
          folders: [],
        });
        return;
      }

      const { source } = await createFsVaultSource(vaultRootDir);
      const data = await loadRoadmap(source, settings);
      const folders = listFolderOptions({
        source,
        roadmapFilename: settings.roadmapFilename,
        sideQuestsFolder: settings.sideQuestsFolder,
        activeBasePath: settings.roadmapBasePath,
        folderVisibility: settings.folderVisibility,
      });

      sendJson(res, 200, { data, folders });
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/preview') {
      const { vaultRootDir, hasValidVault } = resolveVaultRoot({ cliVault, envFilePath });
      if (!hasValidVault || !vaultRootDir) {
        sendJson(res, 200, { file: null, markdown: '' });
        return;
      }

      const { source } = await createFsVaultSource(vaultRootDir);
      const preview = await loadNotePreview({
        source,
        notePath: url.searchParams.get('notePath') ?? '',
        sourcePath: url.searchParams.get('sourcePath') ?? '',
        resolvedPath: url.searchParams.get('resolvedPath') ?? undefined,
      });
      sendJson(res, 200, preview);
      return;
    }

    sendText(res, 404, 'text/plain; charset=utf-8', 'Not found');
  }

  async function buildConfigResponse() {
    const { vaultRootDir, hasValidVault } = resolveVaultRoot({ cliVault, envFilePath });
    if (!hasValidVault || !vaultRootDir) {
      return {
        vaultRootDir: null,
        defaultBasePath: '',
        folders: [],
        vaultError: 'Vault path is not configured or does not exist.',
      };
    }

    const vaultError = checkDirectoryReadable(vaultRootDir);
    if (vaultError) {
      return {
        vaultRootDir,
        defaultBasePath: path.basename(vaultRootDir),
        folders: [],
        vaultError,
      };
    }

    const { source, rootLabel } = await createFsVaultSource(vaultRootDir);
    const folders = listFolderOptions({
      source,
      roadmapFilename: DEFAULT_SETTINGS.roadmapFilename,
      sideQuestsFolder: DEFAULT_SETTINGS.sideQuestsFolder,
      activeBasePath: '',
    });

    const preferred = pickDefaultFolder(folders, rootLabel);
    const defaultBasePath = preferred?.path ?? rootLabel;
    const resolvedFolders =
      folders.length > 0
        ? folders
        : listFolderOptions({
            source,
            roadmapFilename: DEFAULT_SETTINGS.roadmapFilename,
            sideQuestsFolder: DEFAULT_SETTINGS.sideQuestsFolder,
            activeBasePath: defaultBasePath,
          });

    return { vaultRootDir, defaultBasePath, folders: resolvedFolders, vaultError: null };
  }

  return { handleRequest };
}

export { createPreviewHandler };
