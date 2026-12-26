import esbuild from 'esbuild';
import esbuildSvelte from 'esbuild-svelte';
import { readdirSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import process from 'node:process';

import { createTailwindCssPlugin } from '../scripts/create-tailwind-esbuild-plugin.mjs';
import { DEFAULT_SETTINGS } from '../src/config/plugin-config.ts';
import { listFsFolderOptions } from './list-fs-folder-options.ts';
import { loadFsNotePreview, loadFsRoadmap } from './load-fs-roadmap.ts';
import {
  pickDefaultFolder,
  readDotEnvFile,
  resolveVaultRoot,
  watchEnvFile,
} from './resolve-preview-env.mjs';

const HOST = '127.0.0.1';
const DEFAULT_PORT = 4173;
const ENV_FILE_PATH = path.resolve(process.cwd(), '.env');

const cliArgs = parseCliArgs(process.argv.slice(2));
const initialEnv = readDotEnvFile(ENV_FILE_PATH);
const port =
  cliArgs.port ??
  (Number(process.env.PREVIEW_PORT || initialEnv.PREVIEW_PORT) || DEFAULT_PORT);

const bundleState = {
  js: '',
  css: '',
  error: null,
  buildCount: 0,
};

const sseClients = new Set();
let lastLoggedVaultDir = null;

const captureBundlePlugin = {
  name: 'capture-preview-bundle',
  setup(build) {
    build.onEnd(result => {
      if (result.errors.length > 0) {
        bundleState.error = result.errors.map(err => err.text).join('\n');
        console.error('[preview] Build error:\n', bundleState.error);
        return;
      }

      bundleState.error = null;
      for (const file of result.outputFiles ?? []) {
        if (file.path.endsWith('.js')) bundleState.js = file.text;
        else if (file.path.endsWith('.css')) bundleState.css = file.text;
      }

      bundleState.buildCount++;
      if (bundleState.buildCount > 1) {
        broadcastReload();
      }
    });
  },
};

const esbuildContext = await esbuild.context({
  entryPoints: ['preview/mount-preview.ts'],
  bundle: true,
  write: false,
  format: 'esm',
  target: 'es2020',
  logLevel: 'info',
  sourcemap: 'inline',
  outfile: 'preview.js',
  conditions: ['svelte', 'browser'],
  plugins: [
    createTailwindCssPlugin(),
    esbuildSvelte({
      compilerOptions: {
        css: 'external',
      },
    }),
    captureBundlePlugin,
  ],
  loader: {
    '.svg': 'text',
  },
});

await esbuildContext.rebuild();
await esbuildContext.watch();

const envWatcher = watchEnvFile(ENV_FILE_PATH, () => {
  logActiveVault('reloaded .env');
  broadcastReload();
});

const server = http.createServer((req, res) => {
  void handleRequest(req, res).catch(err => {
    console.error('[preview] Request error:', err);
    sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
  });
});

server.listen(port, HOST, () => {
  console.log(`\n[preview] Nexus Roadmap preview running at http://${HOST}:${port}`);
  logActiveVault('startup');
});

process.on('SIGINT', () => {
  void shutdown();
});
process.on('SIGTERM', () => {
  void shutdown();
});

async function shutdown() {
  envWatcher?.close();
  for (const res of sseClients) res.end();
  sseClients.clear();
  server.close();
  await esbuildContext.dispose();
  process.exit(0);
}

async function handleRequest(req, res) {
  const url = new URL(req.url || '/', `http://${HOST}:${port}`);

  if (req.method === 'GET' && url.pathname === '/') {
    sendText(res, 200, 'text/html; charset=utf-8', buildIndexHtml());
    return;
  }

  if (req.method === 'GET' && url.pathname === '/preview.js') {
    if (bundleState.error) {
      sendText(res, 500, 'text/plain; charset=utf-8', bundleState.error);
      return;
    }
    sendText(res, 200, 'application/javascript; charset=utf-8', bundleState.js);
    return;
  }

  if (req.method === 'GET' && url.pathname === '/preview.css') {
    sendText(res, 200, 'text/css; charset=utf-8', bundleState.css);
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    });
    res.write(': connected\n\n');
    sseClients.add(res);
    req.on('close', () => sseClients.delete(res));
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/config') {
    sendJson(res, 200, await buildConfigResponse());
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/roadmap') {
    const body = await readJsonBody(req);
    const settings = { ...DEFAULT_SETTINGS, ...(body?.settings ?? {}) };
    const { vaultRootDir, hasValidVault } = resolveVaultRoot({
      cliVault: cliArgs.vault,
      envFilePath: ENV_FILE_PATH,
    });

    if (!hasValidVault || !vaultRootDir) {
      sendJson(res, 200, {
        data: { topics: [], hiddenTopics: [], sideQuests: [] },
        folders: [],
      });
      return;
    }

    const [data, folders] = await Promise.all([
      loadFsRoadmap({ vaultRootDir, settings }),
      listFsFolderOptions({
        vaultRootDir,
        roadmapFilename: settings.roadmapFilename,
        sideQuestsFolder: settings.sideQuestsFolder,
        activeBasePath: settings.roadmapBasePath,
      }),
    ]);

    sendJson(res, 200, { data, folders });
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/preview') {
    const { vaultRootDir, hasValidVault } = resolveVaultRoot({
      cliVault: cliArgs.vault,
      envFilePath: ENV_FILE_PATH,
    });
    if (!hasValidVault || !vaultRootDir) {
      sendJson(res, 200, { file: null, markdown: '' });
      return;
    }

    const preview = await loadFsNotePreview({
      vaultRootDir,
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
  const { vaultRootDir, hasValidVault } = resolveVaultRoot({
    cliVault: cliArgs.vault,
    envFilePath: ENV_FILE_PATH,
  });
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

  const rootLabel = path.basename(vaultRootDir);
  const folders = await listFsFolderOptions({
    vaultRootDir,
    roadmapFilename: DEFAULT_SETTINGS.roadmapFilename,
    sideQuestsFolder: DEFAULT_SETTINGS.sideQuestsFolder,
    activeBasePath: '',
  });

  const preferred = pickDefaultFolder(folders, rootLabel);
  const defaultBasePath = preferred?.path ?? rootLabel;
  const resolvedFolders =
    folders.length > 0
      ? folders
      : await listFsFolderOptions({
          vaultRootDir,
          roadmapFilename: DEFAULT_SETTINGS.roadmapFilename,
          sideQuestsFolder: DEFAULT_SETTINGS.sideQuestsFolder,
          activeBasePath: defaultBasePath,
        });

  return { vaultRootDir, defaultBasePath, folders: resolvedFolders, vaultError: null };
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

function logActiveVault(reason) {
  const { vaultRootDir, hasValidVault, rawVaultPath } = resolveVaultRoot({
    cliVault: cliArgs.vault,
    envFilePath: ENV_FILE_PATH,
  });
  if (vaultRootDir === lastLoggedVaultDir && reason !== 'startup') return;
  lastLoggedVaultDir = vaultRootDir;

  if (hasValidVault && vaultRootDir) {
    const readError = checkDirectoryReadable(vaultRootDir);
    if (readError) {
      console.error(`[preview] ${readError}`);
      return;
    }
    console.log(`[preview] Reading vault (read-only): ${vaultRootDir}`);
  } else if (rawVaultPath) {
    console.warn(`[preview] Configured vault path does not exist: ${vaultRootDir}`);
  } else {
    console.warn(
      '[preview] No valid vault path found. Set TEST_VAULT_PATH / PREVIEW_VAULT_PATH in .env or pass --vault <path>.',
    );
  }
}

function broadcastReload() {
  for (const res of sseClients) {
    res.write('event: reload\ndata: rebuilt\n\n');
  }
}

function buildIndexHtml() {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Nexus Roadmap — Standalone Preview</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@500;600;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap"
      rel="stylesheet"
    />
    <link rel="stylesheet" href="/preview.css" />
    <style>
      :root {
        --font-interface: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        --font-monospace: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
      }

      html, body, #app {
        width: 100%;
        height: 100%;
        margin: 0;
        padding: 0;
        overflow: hidden;
        background: #141724;
      }

      .cr-preview-toast {
        position: fixed;
        left: 16px;
        bottom: 16px;
        z-index: 9999;
        padding: 8px 12px;
        background: rgba(26, 27, 38, 0.96);
        border: 1px solid #7dcfff;
        color: #c0caf5;
        font-family: "JetBrains Mono", ui-monospace, monospace;
        font-size: 11px;
        opacity: 0;
        pointer-events: none;
        transform: translateY(6px);
        transition: opacity 150ms ease, transform 150ms ease;
      }

      .cr-preview-toast.is-visible {
        opacity: 1;
        transform: translateY(0);
      }
    </style>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/preview.js"></script>
  </body>
</html>`;
}

async function readJsonBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (chunks.length === 0) return {};

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return {};
  }
}

function sendJson(res, statusCode, payload) {
  sendText(res, statusCode, 'application/json; charset=utf-8', JSON.stringify(payload));
}

function sendText(res, statusCode, contentType, body) {
  res.writeHead(statusCode, {
    'Content-Type': contentType,
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function parseCliArgs(args) {
  const parsed = { port: null, vault: null };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--port' && args[i + 1]) {
      parsed.port = Number(args[++i]);
    } else if (arg === '--vault' && args[i + 1]) {
      parsed.vault = args[++i];
    }
  }

  return parsed;
}
