# Architecture Overview

## Data & Render Flow

```text
Obsidian Vault (Markdown + file events)
  └─ src/vault/         Discover folders, read files, resolve wikilinks, hydrate (RR)/(Review), watch changes
       └─ src/parser/   Pure Markdown -> sections, bullets, wikilinks, side quests, note previews
            └─ src/model/    Domain types, stats aggregation, visibility rules, spotlight highlight & lookup
                 └─ src/layout/   Dynamic radii, spine-and-ribs placement, AABB de-overlap, 45° PCB traces
                      ├─ src/graph/   PixiJS v8 WebGL/Canvas renderer, PCB & node layers, camera, SVG texture cache
                      ├─ src/ui/      Svelte 5 + Tailwind CSS v4 HUD, folder picker, overlays & read-only inspector
                      └─ src/view/    Thin Obsidian ItemView orchestrator & sidebar auto-collapse controller
```

Dependency rule: **Pure layers** (`config`, `theme`, `model`, `parser`, `layout`, `format`) have zero `obsidian` or DOM dependencies (and `theme/` avoids `.svg` imports) so they run directly under `node --test`. `graph/` and `ui/` communicate back to `view/skill-tree-view.ts` strictly through callback/action objects (no circular imports).

---

## Folder Map

| Path | Layer | Responsibility |
| :--- | :--- | :--- |
| `src/main.ts` | Entry | Obsidian `Plugin` lifecycle (`NexusRoadmapPlugin`), ribbon icon, command, settings persistence. |
| `src/config/` | Pure | Centralized constants: layout/camera/tooltip dimensions (`layout-config.ts`), plugin defaults & view type (`plugin-config.ts`), theme helper aliases (`theme-config.ts`), SVG stencil lookup (`topic-icons.ts`). |
| `src/theme/` | Pure | Visual theme contract (`theme-types.ts`), built-in Tokyo Night × Cyberpunk theme (`cyberpunk-theme.ts`), and registry lookup (`theme-registry.ts`). |
| `src/model/` | Pure | Shared interfaces/types (`roadmap-types.ts`), progress/review stats (`get-roadmap-stats.ts`), node lookup & selection reconciliation (`find-roadmap-target.ts`), spotlight opacity & wire priority (`resolve-graph-highlight.ts`), per-graph folder visibility (`topic-visibility.ts`). |
| `src/parser/` | Pure | Markdown parsing: wikilinks/flags (`parse-wikilink.ts`), bullets & deduped links (`parse-bullet.ts`), roadmap sections (`parse-roadmap-markdown.ts`), side quests (`parse-side-quests-markdown.ts`), note preview blocks (`parse-note-preview.ts`). |
| `src/vault/` | Obsidian | Vault path resolution & `(RR)` hydration (`vault-paths.ts`), folder picker discovery (`list-vault-folders.ts`), topic discovery & loading (`load-vault-roadmap.ts`), side-quest scanning (`load-side-quests.ts`), note preview loading (`load-note-preview.ts`), live-sync watchers (`register-vault-sync.ts`). |
| `src/layout/` | Pure | Shape geometry paths (`build-svg-shapes.ts`), 45° traces & mitered ribbons (`build-pcb-trace.ts`), topic spine/rib bus routing (`build-topic-bus-traces.ts`), AABB collision passes (`resolve-layout-overlaps.ts`), top-level radial placement (`calculate-graph-layout.ts`). |
| `src/format/` | Pure | HTML escaping & inline/body Markdown formatting (`format-markdown-html.ts`), pill index stripping & 2-line wrapping (`format-pill-label.ts`), fallback element-badge SVG & serials (`build-element-badge-svg.ts`). |
| `src/graph/` | PixiJS | WebGL/Canvas graph engine (`create-pixi-graph-engine.ts`), pan/zoom camera (`create-pixi-camera.ts`), PCB traces layer (`build-pixi-pcb-layer.ts`), hubs/pills/quests layer (`build-pixi-nodes-layer.ts`), SVG rasterization cache (`create-svg-texture-cache.ts`), drawing helpers (`pixi-draw-helpers.ts`). |
| `src/ui/` | Svelte 5 | Reactive UI shell (`SkillTreeApp.svelte`), shared runes state/context (`state/`), HUD bar & folder picker (`hud/`), canvas zoom/tooltip overlays (`canvas/`), resizable read-only inspector drawer, checklist/note preview panels & target views (`inspector/`), shared primitives (`components/`). |
| `src/view/` | Obsidian | `ItemView` orchestrator (`skill-tree-view.ts`) bridging vault data, PixiJS engine, and Svelte UI; sidebar auto-collapse controller (`create-sidebar-focus-controller.ts`). |
| `src/settings/` | Obsidian | Plugin settings tab (`roadmap-setting-tab.ts`). |
| `src/styles/` | CSS | Theme tokens & shared primitives (`base.css`) and Tailwind CSS v4 `@theme` mapping (`tailwind.css`); compiled & scoped under `.cyber-roadmap-view` into `styles.css` by `esbuild`. |
| `icons/` | Assets | Standalone `100×100` SVG stencils imported as raw text via `esbuild`. |
| `preview/` | Dev Harness | Standalone localhost browser preview (`server.mjs`, `mount-preview.ts`, `create-preview-actions.ts`, read-only `fs-vault-index.ts` / `load-fs-roadmap.ts` / `load-fs-side-quests.ts` / `list-fs-folder-options.ts`, `render-preview-markdown.ts`). |
| `scripts/` | Build | Shared `esbuild` helpers (`create-tailwind-esbuild-plugin.mjs`) used by both `esbuild.config.mjs` and `preview/server.mjs`. |
| `tests/` | Tests | `node --test` suites covering `parser`, `layout`, `format`, `theme`, `topic-visibility`, `resolve-graph-highlight`, `element-badge`, and `find-roadmap-target`. |

---

## Where to Look

| Task | Files to Check |
| :--- | :--- |
| Change canvas colors, glow opacity, or PCB ribbon profiles | `src/theme/cyberpunk-theme.ts` |
| Change HUD/inspector colors, chamfer clips, or CSS tokens | `src/styles/base.css`, `src/styles/tailwind.css` |
| Adjust hub/pill sizes, spacing, ring radii, or zoom limits | `src/config/layout-config.ts` |
| Change plugin defaults or settings UI | `src/config/plugin-config.ts`, `src/model/roadmap-types.ts`, `src/settings/roadmap-setting-tab.ts` |
| Change `- Roadmap.md`, bullet, wikilink, or `(RR)` parsing | `src/parser/*`, `tests/parser.test.ts` |
| Change folder discovery, visibility rules, Side Quests, or live sync | `src/vault/*`, `src/model/topic-visibility.ts` |
| Fix node overlaps, radial spread, or PCB wire routing | `src/layout/*`, `tests/layout.test.ts` |
| Change PixiJS node/trace rendering, SVG rasterization, or camera physics | `src/graph/*` |
| Change spotlight dimming, hover/selection rules, or wire draw priority | `src/model/resolve-graph-highlight.ts`, `tests/resolve-graph-highlight.test.ts` |
| Edit HUD, folder picker, tooltip, or inspector drawer UI | `src/ui/*` |
| Change view lifecycle, sidebar auto-collapse, or Markdown preview mounting | `src/view/*` |
| Visually inspect UX/canvas in a browser without Obsidian (`npm run preview`) | `preview/*`, `scripts/create-tailwind-esbuild-plugin.mjs` |
