import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { createFsVaultSource } from '../preview/server/create-fs-vault-source.ts';
import { DEFAULT_SETTINGS } from '../src/config/plugin-config.ts';
import {
  listFolderOptions,
  loadNotePreview,
  loadRoadmap,
  normalizeVaultPath,
} from '../src/vault/index.ts';
import type { VaultFileEntry, VaultFolderEntry, VaultSource } from '../src/vault/index.ts';

function createMemoryVaultSource(filesByPath: Record<string, string>): VaultSource {
  const files = new Map<string, { entry: VaultFileEntry; content: string }>();
  const folders = new Map<string, VaultFolderEntry>();
  const getParent = (p: string) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '');

  function ensureFolder(folderPath: string): void {
    const normalized = normalizeVaultPath(folderPath);
    if (folders.has(normalized)) return;
    const segments = normalized ? normalized.split('/') : [];
    folders.set(normalized, { path: normalized, name: segments[segments.length - 1] ?? '', isRoot: !normalized });
    if (segments.length > 1) ensureFolder(segments.slice(0, -1).join('/'));
  }

  for (const [rawPath, content] of Object.entries(filesByPath)) {
    const normalized = normalizeVaultPath(rawPath);
    const name = normalized.includes('/') ? normalized.slice(normalized.lastIndexOf('/') + 1) : normalized;
    const dot = name.lastIndexOf('.');
    ensureFolder(getParent(normalized));
    files.set(normalized, {
      entry: {
        path: normalized,
        name,
        basename: dot >= 0 ? name.slice(0, dot) : name,
        extension: dot >= 0 ? name.slice(dot + 1).toLowerCase() : '',
      },
      content,
    });
  }

  return {
    getFolder: p => folders.get(normalizeVaultPath(p)) ?? null,
    listAllFolders: () => Array.from(folders.values()),
    listChildFolders: p =>
      Array.from(folders.values()).filter(f => !f.isRoot && getParent(f.path) === normalizeVaultPath(p)),
    listChildFiles: p =>
      Array.from(files.values()).map(i => i.entry).filter(f => getParent(f.path) === normalizeVaultPath(p)),
    getFile: p => files.get(normalizeVaultPath(p))?.entry ?? null,
    resolveNoteLink: (notePath, sourcePath) => {
      const target = normalizeVaultPath(notePath.split('#')[0] ?? '');
      const withExt = target.endsWith('.md') ? target : `${target}.md`;
      const sibling = getParent(sourcePath) ? `${getParent(sourcePath)}/${withExt}` : withExt;
      return files.get(withExt)?.entry ?? files.get(sibling)?.entry ?? null;
    },
    readFile: async p => files.get(normalizeVaultPath(p))?.content ?? '',
  };
}

describe('vault module via in-memory VaultSource adapter', () => {
  const source = createMemoryVaultSource({
    '2026/API Design/- Roadmap.md': '### Rate Limiting #must\n- [x] Retries → [[Retries]]\n',
    '2026/API Design/(RR) Retries.md': '---\ntags: [rr]\n---\n# Retries\nUse jitter.',
    '2026/API Design/(RR) Unlinked Note.md': '# Unlinked',
    '2026/Empty Domain/readme.txt': 'stub',
    '2026/- Hidden Folder/- Roadmap.md': '### Hidden\n- [ ] Task',
    '2026/- Side Quests/- Roadmap.md': '### Top Quest\n- [x] Done\n- [ ] Open\n',
    '2026/- Side Quests/Sub Quest/- Roadmap.md': '- [ ] Sub item\n',
    '2026/- Side Quests/Sub Quest/(RR) Guide.md': '# Guide',
    '2026/- Side Quests/_Archive/Old Quest/Notes.md': '# Archived',
  });

  it('loads topics, stubs, hidden folders, (RR) hydration, unlinked reviews, and Side Quests', async () => {
    const data = await loadRoadmap(source, { ...DEFAULT_SETTINGS, roadmapBasePath: '2026' });
    assert.deepEqual(
      data.topics.map(t => ({ label: t.label, hasRoadmapFile: t.hasRoadmapFile })),
      [
        { label: 'API Design', hasRoadmapFile: true },
        { label: 'Empty Domain', hasRoadmapFile: false },
      ],
    );
    assert.equal(data.hiddenTopics?.length, 1);
    assert.equal(data.topics[0].sections[0].needsReview, true);
    assert.equal(data.topics[0].sections[0].linkedNotes[0].resolvedPath, '2026/API Design/(RR) Retries.md');
    assert.deepEqual(data.topics[0].unlinkedReviewNotes, [
      { name: '(RR) Unlinked Note', path: '2026/API Design/(RR) Unlinked Note.md' },
    ]);

    assert.equal(data.sideQuests.length, 3);
    assert.equal(data.sideQuests.find(q => q.label === 'Top Quest')?.lifecycle, 'in_progress');
    assert.equal(data.sideQuests.find(q => q.label === 'Sub Quest')?.needsReview, true);
    const archived = data.sideQuests.find(q => q.label === 'Old Quest');
    assert.deepEqual({ archived: archived?.archived, lifecycle: archived?.lifecycle }, { archived: true, lifecycle: 'completed' });
  });

  it('lists matching folder options with visible domain count and loads frontmatter-stripped previews', async () => {
    const baseOpts = { source, roadmapFilename: '- Roadmap.md', sideQuestsFolder: '- Side Quests', activeBasePath: '2026' };
    const rootOption = listFolderOptions(baseOpts).find(o => o.path === '2026');
    assert.ok(rootOption && rootOption.roadmapCount === 2 && rootOption.subfolderCount === 2);

    const overridden = listFolderOptions({
      ...baseOpts,
      folderVisibility: { '2026': { hidden: [], shown: ['- Hidden Folder'] } },
    });
    assert.equal(overridden.find(o => o.path === '2026')?.roadmapCount, 3);

    const preview = await loadNotePreview({ source, notePath: 'Retries', sourcePath: '2026/API Design/- Roadmap.md' });
    assert.equal(preview.file?.path, '2026/API Design/(RR) Retries.md');
    assert.equal(preview.markdown, '# Retries\nUse jitter.');
  });
});

describe('vault module via Preview FS adapter (createFsVaultSource)', () => {
  it('loads roadmaps, folder options, and previews identically from disk', async () => {
    const tmpRoot = await mkdtemp(path.join(os.tmpdir(), 'nexus-roadmap-fs-'));
    try {
      await mkdir(path.join(tmpRoot, 'Databases'), { recursive: true });
      await writeFile(path.join(tmpRoot, 'Databases', '- Roadmap.md'), '### Indexing #must\n- [x] B-Tree → [[B-Tree]]\n');
      await writeFile(path.join(tmpRoot, 'Databases', '(RR) B-Tree.md'), '---\ntags: [db]\n---\n# B-Tree\nBalanced.');

      const { source, rootLabel, rootReadError } = await createFsVaultSource(tmpRoot);
      assert.equal(rootReadError, null);
      const data = await loadRoadmap(source, { ...DEFAULT_SETTINGS, roadmapBasePath: rootLabel });
      assert.equal(data.topics.length, 1);
      assert.equal(data.topics[0].sections[0].needsReview, true);

      const preview = await loadNotePreview({
        source,
        notePath: 'B-Tree',
        sourcePath: `${rootLabel}/Databases/- Roadmap.md`,
      });
      assert.equal(preview.markdown, '# B-Tree\nBalanced.');
    } finally {
      await rm(tmpRoot, { recursive: true, force: true });
    }
  });
});
