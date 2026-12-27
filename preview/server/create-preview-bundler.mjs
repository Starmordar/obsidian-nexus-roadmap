import esbuild from 'esbuild';
import esbuildSvelte from 'esbuild-svelte';

import { createTailwindCssPlugin } from '../../scripts/create-tailwind-esbuild-plugin.mjs';

async function createPreviewBundler() {
  const state = { js: '', css: '', error: null, buildCount: 0 };
  const sseClients = new Set();

  const captureBundlePlugin = {
    name: 'capture-preview-bundle',
    setup(build) {
      build.onEnd(result => {
        if (result.errors.length > 0) {
          state.error = result.errors.map(err => err.text).join('\n');
          console.error('[preview] Build error:\n', state.error);
          return;
        }

        state.error = null;
        for (const file of result.outputFiles ?? []) {
          if (file.path.endsWith('.js')) state.js = file.text;
          else if (file.path.endsWith('.css')) state.css = file.text;
        }

        state.buildCount++;
        if (state.buildCount > 1) broadcastReload();
      });
    },
  };

  const context = await esbuild.context({
    entryPoints: ['preview/client/mount-preview.ts'],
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
      esbuildSvelte({ compilerOptions: { css: 'external' } }),
      captureBundlePlugin,
    ],
    loader: { '.svg': 'text', '.woff2': 'dataurl' },
  });

  await context.rebuild();
  await context.watch();

  function broadcastReload() {
    for (const res of sseClients) {
      res.write('event: reload\ndata: rebuilt\n\n');
    }
  }

  function registerSseClient(req, res) {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    });
    res.write(': connected\n\n');
    sseClients.add(res);
    req.on('close', () => sseClients.delete(res));
  }

  async function dispose() {
    for (const res of sseClients) res.end();
    sseClients.clear();
    await context.dispose();
  }

  return { state, broadcastReload, registerSseClient, dispose };
}

export { createPreviewBundler };
