import tailwindcss from '@tailwindcss/postcss';
import postcss from 'postcss';
import { readFile } from 'fs/promises';
import path from 'path';

const VIEW_SCOPE = '.cyber-roadmap-view';

function createTailwindCssPlugin() {
  return {
    name: 'tailwind-css',
    setup(build) {
      build.onLoad({ filter: /tailwind\.css$/, namespace: 'file' }, async args => {
        const source = await readFile(args.path, 'utf8');
        const result = await postcss([
          tailwindcss({ base: process.cwd() }),
          scopeTailwindToObsidianView(),
        ]).process(source, { from: args.path });

        const watchFiles = [];
        const watchDirs = [];
        for (const msg of result.messages) {
          if (msg.type === 'dependency' && msg.file) {
            watchFiles.push(msg.file);
          } else if (msg.type === 'dir-dependency' && msg.dir) {
            watchDirs.push(msg.dir);
          }
        }

        return {
          contents: result.css,
          loader: 'css',
          resolveDir: path.dirname(args.path),
          watchFiles,
          watchDirs,
        };
      });
    },
  };
}

function scopeTailwindToObsidianView() {
  return {
    postcssPlugin: 'scope-tailwind-to-obsidian-view',
    OnceExit(root) {
      root.walkRules(rule => {
        let ancestor = rule.parent;
        while (ancestor) {
          if (ancestor.type === 'rule') return;
          if (ancestor.type === 'atrule' && ancestor.name === 'keyframes') return;
          ancestor = ancestor.parent;
        }

        rule.selectors = rule.selectors.map(scopeSelectorForObsidian);
      });

      // Unwrap @layer theme / utilities / properties so Obsidian's unlayered app.css
      // cannot override Tailwind utilities due to CSS Cascade Layer precedence.
      root.walkAtRules('layer', atRule => {
        if (atRule.nodes && atRule.nodes.length > 0) {
          atRule.replaceWith(atRule.nodes);
        } else {
          atRule.remove();
        }
      });
    },
  };
}

function scopeSelectorForObsidian(selector) {
  const trimmed = selector.trim();
  if (!trimmed) return trimmed;
  if (trimmed.startsWith(VIEW_SCOPE)) return trimmed;
  if (trimmed === ':root' || trimmed === ':host') return VIEW_SCOPE;
  if (trimmed === '*') return `${VIEW_SCOPE} *`;
  if (trimmed.startsWith('::') || trimmed.startsWith(':')) {
    return `${VIEW_SCOPE} ${trimmed}`;
  }
  return `${VIEW_SCOPE} ${trimmed}`;
}

export { createTailwindCssPlugin };
