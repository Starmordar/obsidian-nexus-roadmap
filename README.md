# Nexus Roadmap

An Obsidian desktop plugin that turns Markdown checklists and vault folders into a strictly **read-only, live-synced** interactive radial roadmap.

Point it at any folder in your vault (or the vault root) to visualize child folders as domain hubs, `##` / `###` checklist sections as connected nodes, and standalone tasks as **Outer Orbit Side Quests** — complete with an inspector drawer, inline note previews, review filters, and an opinionated Tokyo Night × Cyberpunk PCB aesthetic.

## Features

- **Strictly read-only & live-synced** — Never edits or toggles your Markdown files. Changes made in Obsidian update the roadmap automatically.
- **Automatic domain discovery** — Any child folder under your chosen root becomes a topic hub. Switch root folders on the fly from the top-left HUD picker and show/hide individual folders per graph.
- **Interactive WebGL canvas** — Hardware-accelerated PixiJS v8 renderer with smooth pan/zoom, fit-to-screen, expand/collapse per topic or globally, hover tooltips, and spotlight highlighting.
- **Priority & review tracking** — Separate HUD progress bars for `#required` / `#must` (default) and `#nice_to_have` / `#nice` sections, plus a `NEEDS REVIEW` filter for headings or notes tagged `(Review)` or `(RR)`.
- **Outer Orbit Side Quests** — Track standalone quests in `- Side Quests/` (active diamonds and completed/archived hexagons) without affecting your main roadmap progress bars.
- **Built-in Inspector Drawer** — Resizable side panel showing checklists, deduplicated `[[wikilink]]` references, rendered read-only Markdown note previews, and one-click jump to open any note or heading in Obsidian.

## Vault Structure & Markdown Conventions

### Folder Layout

```text
<Active Root Folder>/
├── Databases/
│   ├── - Roadmap.md            # Parsed into section nodes under the "Databases" hub
│   ├── Indexing (RR).md        # Flagged for review automatically via (RR) / (Review)
│   └── Transactions.md
├── Distributed Systems/
│   └── - Roadmap.md
├── Empty Topic/                # Folder without - Roadmap.md renders as a STUB hub
├── - Overview/                 # Folders starting with "." or "-" are hidden by default
└── - Side Quests/              # Rendered on the Outer Orbit (excluded from main progress)
    ├── - Roadmap.md            # Optional: ## headings become individual side quests
    ├── Auth Refactor/
    │   ├── - Roadmap.md        # Optional checklist tracker for a subfolder quest
    │   └── Notes.md
    ├── Quick Research/         # Subfolder with notes only (no checklist) -> completed quest
    │   └── Summary.md
    └── _Archive/               # Archived quest subfolders render as completed hexagons
        └── Legacy Migration/
            └── - Roadmap.md
```

- Folders starting with `.` or `-` are hidden by default and can be toggled on/off per graph root from the Core overview in the inspector drawer.
- Topic hubs without a `- Roadmap.md` file still appear as **stub** nodes so you can scaffold domains early.

### `- Roadmap.md` Format

Each `##` or `###` heading becomes a section pill attached to its topic hub:

```markdown
## 01. Query Optimization #must
- [x] B-Tree vs Hash indexes · [[Indexing]]
- [ ] Explain plans & sequential scans · [[Query Plans (RR)#Execution Plans]]

## 02. Sharding & Partitioning #nice
- [ ] Consistent hashing [[Sharding#Consistent Hashing]]
```

- **Priority tags**: `#required` / `#must` (default when omitted) and `#nice_to_have` / `#nice`. Place the tag on the heading or on the line immediately below it.
- **Progress**: Computed from standard Markdown task checkboxes (`- [x]` / `- [ ]`).
- **Review flags**: Adding `(Review)` or `(RR)` (case-insensitive) to a section heading, a linked note name, or any Markdown note inside the topic folder highlights the node in yellow, adds a `REV` badge, and surfaces it under `NEEDS REVIEW`.
- **Wikilinks**: Supports `[[Note]]`, `[[Note|Alias]]`, and `[[Note#Heading]]` inline or trailing (multiple links separated by `·` or `,`). Clicking a link previews the note inside the inspector; `Cmd/Ctrl + Click` opens it directly in Obsidian.

### Side Quests (`- Side Quests/`)

Side quests are rendered on the Outer Orbit and excluded from the `REQUIRED` and `NICE TO HAVE` HUD progress bars. Four layouts are supported simultaneously:

1. **Top-level `- Roadmap.md`** inside `- Side Quests/`: each `##` / `###` heading becomes a quest (add `#archived` / `#done` / `#completed` to mark archived).
2. **Subfolder with `- Roadmap.md`**: checklist items track progress, and sibling Markdown files appear in the Notes tab.
3. **Freeform subfolder**: any subfolder with Markdown notes and no checklist file renders as a completed quest.
4. **`_Archive/` subfolder**: any quest subfolder inside `_Archive/` renders as completed.

## Settings

| Setting | Default | Description |
| :--- | :--- | :--- |
| **Active graph root folder** | *(vault root)* | Vault-relative folder whose child folders form the roadmap (also switchable from the HUD). |
| **Roadmap filename** | `- Roadmap.md` | Checklist filename parsed inside each topic folder and Side Quests. |
| **Side Quests folder** | `- Side Quests` | Subfolder under the active root used for Outer Orbit quests. |
| **Scroll zoom step (%)** | `6` | Zoom percentage per wheel notch (1–25%). |
| **Auto-collapse left / right sidebar** | `true` / `true` | Automatically collapses Obsidian sidebars while the Nexus Roadmap tab is active and restores them when switching away. |

## Installation

### Manual Installation

1. Build the plugin (or download `main.js`, `manifest.json`, and `styles.css` from a release).
2. Copy those three files into `<your-vault>/.obsidian/plugins/nexus-roadmap/`.
3. Restart Obsidian (or reload community plugins) and enable **Nexus Roadmap** in **Settings → Community plugins**.
4. Open the roadmap via the left ribbon icon or the command palette (`Nexus Roadmap: Open roadmap`).

> **Note**: This plugin is desktop-only (`isDesktopOnly: true`) and requires Obsidian `1.5.0` or newer.

## Development

```bash
npm install
npm run dev     # Watch mode (esbuild + Svelte 5 + Tailwind CSS v4)
npm run build   # Type-check and production build -> main.js & styles.css
npm test        # Run unit tests (node --test)
```

## License

[MIT](./LICENSE) © Roman Borovik
