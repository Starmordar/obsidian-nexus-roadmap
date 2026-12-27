import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DRAWER_RESIZE_CONFIG } from '../src/config/layout-config.ts';
import type { ReviewNoteEntry, VaultFolderOption } from '../src/model/roadmap-types.ts';
import {
  filterFolderOptions,
  findInitialFolderIndex,
} from '../src/ui/folder-picker/folder-picker-model.ts';
import { clampDrawerWidth, clampResponsiveWidth } from '../src/ui/inspector/drawer-resize.ts';
import {
  mapReviewEntryRows,
  toReviewLinkedNoteGroup,
} from '../src/ui/inspector/views/review-log-helpers.ts';
import {
  buildHighlightedSegments,
  buildQuickJumpFilterTabs,
  formatQuickJumpFooterSummary,
  getActiveFilterTotal,
  getNextFilterSelection,
  toggleSearchFilter,
} from '../src/ui/quick-jump/quick-jump-view-model.ts';
import { getPlatformShortcuts } from '../src/ui/shared/platform.ts';

describe('drawer-resize clamping', () => {
  it('enforces minimum width, workspace ratio, and minimum canvas width', () => {
    assert.equal(clampDrawerWidth(120, 1200), DRAWER_RESIZE_CONFIG.minWidth);
    assert.equal(clampDrawerWidth(1000, 1000), 1000 - DRAWER_RESIZE_CONFIG.minCanvasWidth);
    assert.equal(clampDrawerWidth(480, 0), 480);
  });

  it('applies responsive cap only when manual wide override is inactive', () => {
    const capped = clampResponsiveWidth(600, 1000, false);
    assert.equal(capped, Math.floor(1000 * DRAWER_RESIZE_CONFIG.responsiveMaxRatio));
    assert.equal(clampResponsiveWidth(600, 1000, true), 600);
  });
});

describe('folder-picker-model', () => {
  const options: VaultFolderOption[] = [
    { name: '2026 roadmap', path: '6 - Main Notes/2026 roadmap', roadmapCount: 5, subfolderCount: 5 },
    { name: 'System Design', path: 'Study/System Design', roadmapCount: 2, subfolderCount: 3 },
  ];

  it('filters by name or path and marks active selection', () => {
    const rows = filterFolderOptions({
      options,
      query: 'study',
      activeKey: 'Study/System Design',
    });
    assert.equal(rows.length, 1);
    assert.equal(rows[0].option.name, 'System Design');
    assert.equal(rows[0].isActive, true);
  });

  it('finds active folder index with safe fallback to 0', () => {
    assert.equal(findInitialFolderIndex(options, 'Study/System Design'), 1);
    assert.equal(findInitialFolderIndex(options, 'missing'), 0);
    assert.equal(findInitialFolderIndex(options, ''), 0);
  });
});

describe('quick-jump-view-model', () => {
  it('builds conditional filter tabs and cycles wrap-around in both directions', () => {
    const tabs = buildQuickJumpFilterTabs({
      tabCounts: { all: 8, topic: 2, section: 4, quest: 1, review: 1 },
      hasQuery: false,
      hasQuests: true,
      hasReviews: true,
    });
    assert.deepEqual(
      tabs.map(tab => tab.id),
      ['all', 'topic', 'section', 'quest', 'review'],
    );
    assert.equal(tabs[0].label, 'Overview');
    assert.deepEqual([...getNextFilterSelection(tabs, new Set(['review']), 1)], []);
    assert.deepEqual([...getNextFilterSelection(tabs, new Set(), -1)], ['review']);
    assert.deepEqual([...getNextFilterSelection(tabs, new Set(['topic', 'quest']), 1)], []);
  });

  it('toggles multi-select filters and computes combined filter totals', () => {
    let active = toggleSearchFilter(new Set(), 'topic');
    active = toggleSearchFilter(active, 'quest');
    assert.deepEqual([...active], ['topic', 'quest']);

    assert.equal(
      getActiveFilterTotal({ all: 8, topic: 3, section: 5, quest: 2, review: 1 }, active),
      5,
    );
    assert.equal(
      getActiveFilterTotal({ all: 8, topic: 1, section: 2, quest: 0, review: 3 }, new Set(['review'])),
      3,
    );

    active = toggleSearchFilter(active, 'topic');
    assert.deepEqual([...active], ['quest']);
    active = toggleSearchFilter(active, 'all');
    assert.deepEqual([...active], []);
  });

  it('formats overview, truncated, and match-count footer summaries', () => {
    assert.equal(
      formatQuickJumpFooterSummary({
        trimmedQuery: '',
        hasActiveFilters: false,
        resultCount: 5,
        activeTabTotal: 5,
        topicCount: 3,
        questCount: 2,
      }),
      '3 DOMAINS · 2 QUESTS',
    );
    assert.equal(
      formatQuickJumpFooterSummary({
        trimmedQuery: 'pg',
        hasActiveFilters: false,
        resultCount: 24,
        activeTabTotal: 30,
        topicCount: 3,
        questCount: 2,
      }),
      'SHOWING 24 OF 30 MATCHES',
    );
    assert.equal(
      formatQuickJumpFooterSummary({
        trimmedQuery: 'mvcc',
        hasActiveFilters: true,
        resultCount: 1,
        activeTabTotal: 1,
        topicCount: 3,
        questCount: 0,
      }),
      '1 MATCH',
    );
  });

  it('assigns unique offset-based keys to highlighted segments', () => {
    const segments = buildHighlightedSegments('MVCC and MVCC', 'mvcc');
    assert.equal(segments.length, 3);
    assert.equal(segments[0].isMatch, true);
    assert.equal(segments[1].isMatch, false);
    assert.equal(segments[2].isMatch, true);
    assert.notEqual(segments[0].key, segments[2].key);
  });
});

describe('review-log-helpers', () => {
  it('maps review entries to rows and LinkedNoteGroup previews', () => {
    const entry: ReviewNoteEntry = {
      key: 'Databases/Vacuum.md',
      notePath: 'Databases/Vacuum.md',
      resolvedPath: 'Databases/Vacuum.md',
      noteName: 'Vacuum',
      sourcePath: 'Databases/- Roadmap.md',
      isHeadingOnly: false,
      references: [
        { kind: 'section', targetId: 'sec-1', label: 'Databases', sublabel: 'MVCC' },
        { kind: 'quest', targetId: 'sq-1', label: 'Deadlock' },
      ],
    };

    const rows = mapReviewEntryRows([entry]);
    assert.equal(rows[0].referenceRows[0].text, 'Databases · MVCC');
    assert.equal(rows[0].referenceRows[0].marker, '→');
    assert.equal(rows[0].referenceRows[1].marker, '◆');

    const group = toReviewLinkedNoteGroup(entry);
    assert.equal(group.needsReview, true);
    assert.equal(group.references[0].marker, 'arrow');
    assert.equal(group.references[1].marker, 'diamond');
  });
});

describe('getPlatformShortcuts', () => {
  it('formats Mac and non-Mac shortcut labels cleanly', () => {
    assert.deepEqual(getPlatformShortcuts(true), {
      isMac: true,
      modifierKey: '⌘',
      quickJumpTitle: '⌘ K',
      quickJumpKey: '⌘K',
      previewNoteKey: '⌘↵',
    });
    assert.deepEqual(getPlatformShortcuts(false), {
      isMac: false,
      modifierKey: 'Ctrl',
      quickJumpTitle: 'Ctrl + K',
      quickJumpKey: 'Ctrl+K',
      previewNoteKey: 'Ctrl+↵',
    });
  });
});
