# Architecture Overview

## Data & Render Flow

```text
VaultSource seam (src/vault/vault-source.ts)
  ├─ Obsidian Vault adapter  (src/obsidian/vault/create-obsidian-vault-source.ts)
  └─ Preview FS adapter      (preview/server/create-fs-vault-source.ts)
       └─ src/vault/         Pure roadmap, side-quest, folder-option & note-preview loaders
            └─ src/parser/   Pure marked-powered Markdown -> sections, bullets, wikilinks, quests, previews
                 └─ src/model/    Domain types, stats, visibility rules, spotlight highlight & search
                      └─ src/layout/   Dynamic radii, spine-and-ribs placement, AABB de-overlap, 45° PCB traces
                           └─ src/runtime/  Shared SkillTreeRuntime over SkillTreeRuntimeAdapter seam
                                ├─ src/graph/    PixiJS v8 WebGL/Canvas renderer, PCB & node layers, camera
                                ├─ src/ui/       Svelte 5 + Tailwind CSS v4 HUD, folder picker, overlays & inspector
                                ├─ src/obsidian/ Obsidian ItemView, sidebar auto-collapse, vault sync & settings tab
                                └─ preview/      Standalone localhost preview server & browser host adapter
```

Dependency rule: **Pure layers** (`config`, `theme`, `model`, `parser`, `vault`, `layout`, `format`) have zero `obsidian`, `node:fs`, or DOM dependencies (and `theme/` avoids `.svg` imports) so they run directly under `node --test`. `runtime/`, `graph/`, and `ui/` stay free of `obsidian` imports so both Obsidian and `npm run preview` run the exact same runtime and UI.

---

## Folder Map

| Path | Layer | Responsibility |
| :--- | :--- | :--- |
| `src/main.ts` | Entry | Obsidian `Plugin` lifecycle (`NexusRoadmapPlugin`), ribbon icon, command, settings persistence. |
| `src/config/` | Pure | Centralized constants: layout/camera/tooltip dimensions (`layout-config.ts`), plugin defaults & view type (`plugin-config.ts`), theme helper aliases (`theme-config.ts`), SVG stencil lookup (`topic-icons.ts`). |
| `src/theme/` | Pure | Visual theme contract (`theme-types.ts`), built-in Tokyo Night × Cyberpunk theme (`cyberpunk-theme.ts`), and registry lookup (`theme-registry.ts`). |
| `src/model/` | Pure | Shared interfaces/types (`roadmap-types.ts`), progress/review stats (`get-roadmap-stats.ts`), node lookup & selection reconciliation (`find-roadmap-target.ts`), spotlight opacity & wire priority (`resolve-graph-highlight.ts`), per-graph folder visibility (`topic-visibility.ts`), quick-jump search (`search-roadmap-nodes.ts`). |
| `src/parser/` | Pure | `marked`-powered Markdown parsing (`index.ts`): wikilinks/flags (`parse-wikilink.ts`), lexer & checklist helpers (`marked-utils.ts`), code-safe wikilink extraction (`extract-bullet-links.ts`), bullets & deduped links (`parse-bullet.ts`), roadmap sections (`parse-roadmap-markdown.ts`), side quests (`parse-side-quests-markdown.ts`, `build-side-quest.ts`), note preview blocks (`parse-note-preview.ts`). |
| `src/vault/` | Pure | `VaultSource` read-only seam & `(RR)` hydration (`vault-source.ts`), topic discovery & loading (`load-roadmap.ts`, `load-topic.ts`), side-quest scanning (`load-side-quests.ts`, `scan-quest-folder.ts`), folder picker discovery (`list-folder-options.ts`), note preview loading (`load-note-preview.ts`), module interface (`index.ts`). |
| `src/layout/` | Pure | Shape geometry paths (`build-svg-shapes.ts`), 45° traces & mitered ribbons (`build-pcb-trace.ts`), topic spine/rib bus routing (`build-topic-bus-traces.ts`), AABB collision passes (`resolve-layout-overlaps.ts`), top-level radial placement (`calculate-graph-layout.ts`), topic focus bounds (`get-topic-focus-bounds.ts`). |
| `src/format/` | Pure | `marked`-powered inline tokenization, safe note-body HTML & Obsidian preview HTML with callouts, math & Mermaid cards (`format-markdown-html.ts`, `markdown-renderers.ts`, `markdown-safe-helpers.ts`, `obsidian-callout.ts`, `obsidian-math.ts`), pill index stripping & 2-line wrapping (`format-pill-label.ts`), fallback element-badge SVG & serials (`build-element-badge-svg.ts`), search highlight splitting (`highlight-search-text.ts`). |
| `src/runtime/` | Browser | Shared Obsidian-free SkillTree runtime (`create-skill-tree-runtime.ts`, `runtime-types.ts`, `runtime-graph-controller.ts`, `build-host-actions.ts`, `graph-interaction-helpers.ts`, `runtime-settings-actions.ts`, `observe-heading-scroll.ts`) bridging PixiJS, Svelte UI, and host adapters. |
| `src/graph/` | PixiJS | WebGL/Canvas graph engine (`create-pixi-graph-engine.ts`), pan/zoom camera (`camera/`), PCB traces (`pcb/`), hubs/pills/quests (`nodes/`), scene orchestration (`scene/`), SVG rasterization & drawing helpers (`draw/`). |
| `src/ui/` | Svelte 5 | Reactive UI shell (`SkillTreeApp.svelte`), runes state/controller (`state/`), HUD bar (`hud/`), folder picker (`folder-picker/`), canvas overlays (`canvas/`), quick-jump dialog (`quick-jump/`), inspector drawer (`inspector/`), shared primitives (`shared/`), DOM attachments (`attachments/`). |
| `src/obsidian/` | Obsidian | Vault adapter & live sync (`vault/create-obsidian-vault-source.ts`, `vault/register-vault-sync.ts`), thin `ItemView` host & sidebar auto-collapse (`view/skill-tree-view.ts`, `view/create-sidebar-focus-controller.ts`), settings tab (`settings/roadmap-setting-tab.ts`, `settings/render-setting-sections.ts`). |
| `src/styles/` | CSS | Theme tokens & shared primitives (`base.css`), bundled fonts (`fonts.css`), and Tailwind CSS v4 `@theme` mapping (`tailwind.css`); compiled & scoped under `.cyber-roadmap-view` into `styles.css` by `esbuild`. |
| `icons/` | Assets | Standalone `100×100` SVG stencils imported as raw text via `esbuild`. |
| `preview/` | Dev Harness | Standalone localhost browser preview: entry (`server.mjs`), server bundler/router/FS `VaultSource` adapter (`server/`), and browser client adapter (`client/`). |
| `scripts/` | Build | Shared `esbuild` helpers (`create-tailwind-esbuild-plugin.mjs`) used by both `esbuild.config.mjs` and `preview/server/create-preview-bundler.mjs`. |
| `tests/` | Tests | `node --test` suites testing pure module interfaces (`parser`, `side-quests-parser`, `vault-loader`, `format`, `layout`, `theme`, `topic-visibility`, `resolve-graph-highlight`, `element-badge`, `find-roadmap-target`, `search-roadmap-nodes`, `topic-focus-bounds`, `ui-controller`, `ui-helpers`). |

---

## Where to Look

| Task | Files to Check |
| :--- | :--- |
| Change canvas colors, glow opacity, or PCB ribbon profiles | `src/theme/cyberpunk-theme.ts` |
| Change HUD/inspector colors, chamfer clips, or CSS tokens | `src/styles/base.css`, `src/styles/tailwind.css` |
| Adjust hub/pill sizes, spacing, ring radii, or zoom limits | `src/config/layout-config.ts` |
| Change plugin defaults or settings UI | `src/config/plugin-config.ts`, `src/model/roadmap-types.ts`, `src/obsidian/settings/*` |
| Change `- Roadmap.md`, bullet, wikilink, or `(RR)` parsing | `src/parser/*`, `tests/parser.test.ts`, `tests/side-quests-parser.test.ts` |
| Change Markdown inline tokenization or HTML rendering | `src/format/format-markdown-html.ts`, `src/format/markdown-renderers.ts`, `tests/format.test.ts` |
| Change folder discovery, visibility rules, Side Quests, or previews | `src/vault/*`, `src/model/topic-visibility.ts`, `tests/vault-loader.test.ts` |
| Change Obsidian vault adapter, live sync, or sidebar auto-collapse | `src/obsidian/vault/*`, `src/obsidian/view/*` |
| Change shared graph/UI runtime orchestration | `src/runtime/*` |
| Fix node overlaps, radial spread, or PCB wire routing | `src/layout/*`, `tests/layout.test.ts` |
| Change PixiJS node/trace rendering, SVG rasterization, or camera physics | `src/graph/*` |
| Edit HUD, folder picker, tooltip, or inspector drawer UI | `src/ui/*` |
| Visually inspect UX/canvas in a browser without Obsidian (`npm run preview`) | `preview/server.mjs`, `preview/server/*`, `preview/client/*` |
