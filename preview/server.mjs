import http from 'node:http';
import path from 'node:path';
import process from 'node:process';

import { createPreviewBundler } from './server/create-preview-bundler.mjs';
import { createPreviewHandler } from './server/create-preview-handler.mjs';
import { sendJson } from './server/preview-html.mjs';
import {
  checkDirectoryReadable,
  readDotEnvFile,
  resolveVaultRoot,
  watchEnvFile,
} from './server/resolve-preview-env.mjs';

const HOST = '127.0.0.1';
const DEFAULT_PORT = 4173;
const ENV_FILE_PATH = path.resolve(process.cwd(), '.env');

const cliArgs = parseCliArgs(process.argv.slice(2));
const initialEnv = readDotEnvFile(ENV_FILE_PATH);
const port =
  cliArgs.port ?? (Number(process.env.PREVIEW_PORT || initialEnv.PREVIEW_PORT) || DEFAULT_PORT);

const bundler = await createPreviewBundler();
const { handleRequest } = createPreviewHandler({
  host: HOST,
  port,
  cliVault: cliArgs.vault,
  envFilePath: ENV_FILE_PATH,
  bundler,
});

let lastLoggedVaultDir = null;
const envWatcher = watchEnvFile(ENV_FILE_PATH, () => {
  logActiveVault('reloaded .env');
  bundler.broadcastReload();
});

const server = http.createServer((req, res) => {
  void handleRequest(req, res).catch(err => {
    console.error('[preview] Request error:', err);
    sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
  });
});

server.listen(port, HOST, () => {
  process.stdout.write(`\n[preview] Nexus Roadmap preview running at http://${HOST}:${port}\n`);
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
  server.close();
  await bundler.dispose();
  process.exit(0);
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
    process.stdout.write(`[preview] Reading vault (read-only): ${vaultRootDir}\n`);
  } else if (rawVaultPath) {
    console.warn(`[preview] Configured vault path does not exist: ${vaultRootDir}`);
  } else {
    console.warn(
      '[preview] No valid vault path found. Set TEST_VAULT_PATH / PREVIEW_VAULT_PATH in .env or pass --vault <path>.',
    );
  }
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
