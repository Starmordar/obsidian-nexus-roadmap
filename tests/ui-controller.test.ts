import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CAMERA_CONFIG, DRAWER_RESIZE_CONFIG } from '../src/config/layout-config.ts';
import { DEFAULT_SETTINGS } from '../src/config/plugin-config.ts';
import {
  NONE_HIGHLIGHT_MODE,
  deriveHighlightModeForTarget,
} from '../src/model/resolve-graph-highlight.ts';
import type {
  RoadmapPluginSettings,
  SelectedTarget,
  VaultRoadmapData,
} from '../src/model/roadmap-types.ts';
import { createRoadmapSearchIndex } from '../src/model/search-roadmap-nodes.ts';
import { DEFAULT_THEME } from '../src/theme/theme-registry.ts';
import {
  createInitialUiState,
  createUiController,
} from '../src/ui/state/create-ui-controller.ts';
import type { SkillTreeUiState, UiControllerHost } from '../src/ui/state/types.ts';

interface RecordedHostCalls {
  selectTarget: Array<{ target: SelectedTarget; resetTab?: boolean }>;
  clearHighlight: number;
  expandTopic: string[];
  focusNode: Array<{ x: number; y: number; scale?: number }>;
  focusTopic: string[];
  disposePreview: number;
}

function buildFixtureData(): VaultRoadmapData {
  return {
    topics: [
      {
        id: 'topic-db',
        label: 'Databases',
        shortLabel: 'DATABASES',
        serial: 'DB_01',
        folder: 'Databases',
        sourcePath: 'Databases/- Roadmap.md',
        hasRoadmapFile: true,
        sections: [
          {
            id: 'topic-db__0_tx',
            topicId: 'topic-db',
            label: 'Transactions & MVCC',
            rawHeading: 'Transactions & MVCC #required',
            priority: 'required',
            sourcePath: 'Databases/- Roadmap.md',
            items: [],
            linkedNotes: [
              {
                notePath: 'Databases/Postgres Vacuum.md',
                noteName: 'Postgres Vacuum',
                needsReview: false,
                references: [
                  {
                    heading: 'Dead Tuples',
                    alias: 'Vacuum Guide',
                    itemTitle: 'Snapshot Isolation',
                    done: true,
                    linkTarget: 'Databases/Postgres Vacuum',
                  },
                ],
              },
            ],
            needsReview: false,
            x: 120,
            y: 220,
          },
        ],
        angle: 0,
        x: 60,
        y: 60,
      },
    ],
    hiddenTopics: [],
    sideQuests: [
      {
        id: 'sq-1-deadlock',
        serial: 'SQ_01',
        label: 'Postgres Deadlock',
        folderPath: '- Side Quests/Postgres Deadlock/',
        sourcePath: '- Side Quests/Postgres Deadlock/- Roadmap.md',
        hasChecklist: true,
        archived: false,
        items: [],
        linkedNotes: [
          {
            notePath: '- Side Quests/Postgres Deadlock/Lock Graph.md',
            noteName: 'Lock Graph',
            needsReview: false,
            references: [
              {
                heading: 'Wait-For Cycles',
                alias: 'Cycle Detection',
                itemTitle: 'Analyze lock graph',
                done: false,
                linkTarget: '- Side Quests/Postgres Deadlock/Lock Graph',
              },
            ],
          },
        ],
        needsReview: false,
        total: 2,
        done: 1,
        pct: 0.5,
        lifecycle: 'in_progress',
        x: 420,
        y: -180,
      },
    ],
  };
}

function createHarness(overrides?: {
  settings?: Partial<RoadmapPluginSettings>;
  onExpandTopic?: (topicId: string, ui: SkillTreeUiState) => void;
}) {
  const settings: RoadmapPluginSettings = {
    ...DEFAULT_SETTINGS,
    roadmapBasePath: '2026 roadmap',
    ...overrides?.settings,
  };
  const ui = createInitialUiState(settings, DEFAULT_THEME);
  ui.data = buildFixtureData();
  ui.isLoading = false;

  const calls: RecordedHostCalls = {
    selectTarget: [],
    clearHighlight: 0,
    expandTopic: [],
    focusNode: [],
    focusTopic: [],
    disposePreview: 0,
  };

  const host: UiControllerHost = {
    onSelectTarget: (target, options) => {
      calls.selectTarget.push({ target, resetTab: options?.resetTab });
      ui.selectedTarget = target;
      ui.highlightMode = deriveHighlightModeForTarget(ui.data, target);
      if (options?.resetTab) {
        ui.inspectorTab = 'roadmap';
        ui.activeNotePath = null;
        ui.highlightedHeading = null;
      }
      ui.isDrawerOpen = true;
    },
    onClearHighlight: () => {
      calls.clearHighlight += 1;
      ui.highlightMode = NONE_HIGHLIGHT_MODE;
      ui.selectedTarget = { type: 'center', id: 'center-2026' };
    },
    onExpandTopic: topicId => {
      calls.expandTopic.push(topicId);
      overrides?.onExpandTopic?.(topicId, ui);
    },
    onFocusNode: (x, y, scale) => {
      calls.focusNode.push({ x, y, scale });
    },
    onFocusTopic: topicId => {
      calls.focusTopic.push(topicId);
    },
    onDisposePreview: () => {
      calls.disposePreview += 1;
    },
  };

  const controller = createUiController({ ui, host });

  return { ui, controller, calls };
}

describe('createInitialUiState', () => {
  it('initializes overlay, loading, drawer, and clamped width from settings', () => {
    const active = createInitialUiState(
      { ...DEFAULT_SETTINGS, roadmapBasePath: '2026 roadmap', drawerWidth: 120 },
      DEFAULT_THEME,
    );
    assert.equal(active.activeOverlay, 'none');
    assert.equal(active.isLoading, true);
    assert.equal(active.isDrawerOpen, true);
    assert.equal(active.drawerWidth, DRAWER_RESIZE_CONFIG.minWidth);

    const empty = createInitialUiState(
      { ...DEFAULT_SETTINGS, roadmapBasePath: '   ' },
      DEFAULT_THEME,
    );
    assert.equal(empty.isLoading, false);
    assert.equal(empty.isDrawerOpen, false);
  });
});

describe('createUiController — overlays', () => {
  it('keeps overlays mutually exclusive and supports targeted or general close', () => {
    const { ui, controller } = createHarness();

    controller.openOverlay('folder');
    assert.equal(ui.activeOverlay, 'folder');

    controller.openOverlay('quick-jump');
    assert.equal(ui.activeOverlay, 'quick-jump');

    controller.closeOverlay('folder');
    assert.equal(ui.activeOverlay, 'quick-jump');

    controller.toggleOverlay('legend');
    assert.equal(ui.activeOverlay, 'legend');

    controller.toggleOverlay('legend');
    assert.equal(ui.activeOverlay, 'none');

    controller.openOverlay('folder');
    controller.closeOverlay();
    assert.equal(ui.activeOverlay, 'none');
  });

  it('guards quick-jump overlay when no active roadmap is selected', () => {
    const { ui, controller } = createHarness({
      settings: { roadmapBasePath: '' },
    });

    controller.openOverlay('quick-jump');
    assert.equal(ui.activeOverlay, 'none');

    controller.openOverlay('folder');
    assert.equal(ui.activeOverlay, 'folder');

    controller.toggleOverlay('quick-jump');
    assert.equal(ui.activeOverlay, 'folder');

    controller.openOverlay('legend');
    assert.equal(ui.activeOverlay, 'legend');
  });
});

describe('createUiController — drawer & inspector state', () => {
  it('toggles drawer state and disposes preview on close', () => {
    const { ui, controller, calls } = createHarness();

    assert.equal(ui.isDrawerOpen, true);
    controller.closeDrawer();
    assert.equal(ui.isDrawerOpen, false);
    assert.equal(calls.disposePreview, 1);

    controller.toggleDrawer();
    assert.equal(ui.isDrawerOpen, true);
    assert.equal(calls.disposePreview, 1);

    controller.toggleDrawer();
    assert.equal(ui.isDrawerOpen, false);
    assert.equal(calls.disposePreview, 2);

    controller.openDrawer();
    assert.equal(ui.isDrawerOpen, true);
  });

  it('manages inspector tabs, note previews, and disposes preview only when leaving notes', () => {
    const { ui, controller, calls } = createHarness();

    controller.setInspectorTab('roadmap');
    assert.equal(calls.disposePreview, 0);

    controller.openNotesTab('Databases/Postgres Vacuum.md');
    assert.equal(ui.inspectorTab, 'notes');
    assert.equal(ui.activeNotePath, 'Databases/Postgres Vacuum.md');
    assert.equal(calls.disposePreview, 0);

    controller.openNotesTab('Databases/Other.md');
    assert.equal(ui.activeNotePath, 'Databases/Postgres Vacuum.md');

    controller.previewNote('Databases/Postgres Vacuum.md', 'Dead Tuples');
    assert.equal(ui.inspectorTab, 'notes');
    assert.equal(ui.activeNotePath, 'Databases/Postgres Vacuum.md');
    assert.equal(ui.highlightedHeading, 'Dead Tuples');

    controller.selectPreviewNote('Databases/Postgres Vacuum.md');
    assert.equal(ui.highlightedHeading, null);

    controller.setInspectorTab('roadmap');
    assert.equal(ui.inspectorTab, 'roadmap');
    assert.equal(calls.disposePreview, 1);

    controller.setInspectorTab('roadmap');
    assert.equal(calls.disposePreview, 1);
  });

  it('toggles dense checklist item expansion cleanly', () => {
    const { ui, controller } = createHarness();

    controller.toggleDenseItem('sec:0');
    assert.equal(ui.expandedDenseItems['sec:0'], true);

    controller.toggleDenseItem('sec:0');
    assert.equal('sec:0' in ui.expandedDenseItems, false);
  });
});

describe('createUiController — filters & composite navigation', () => {
  it('handles selectCore, toggleReviewFilter, and toggleSideQuestsLog', () => {
    const emptyHarness = createHarness({ settings: { roadmapBasePath: '' } });
    emptyHarness.controller.selectCore();
    assert.equal(emptyHarness.calls.selectTarget.length, 0);

    const { ui, controller, calls } = createHarness();

    controller.toggleReviewFilter();
    assert.deepEqual(calls.selectTarget.at(-1), {
      target: { type: 'reviews-log', id: 'reviews-log' },
      resetTab: true,
    });
    assert.equal(ui.highlightMode.kind, 'review');

    controller.toggleReviewFilter();
    assert.equal(calls.clearHighlight, 1);

    controller.toggleSideQuestsLog();
    assert.deepEqual(calls.selectTarget.at(-1), {
      target: { type: 'quests-log', id: 'quests-log' },
      resetTab: true,
    });
    assert.equal(ui.highlightMode.kind, 'outer-orbit');

    controller.toggleSideQuestsLog();
    assert.equal(calls.clearHighlight, 2);

    controller.selectCore();
    assert.deepEqual(calls.selectTarget.at(-1), {
      target: { type: 'center', id: 'center-2026' },
      resetTab: true,
    });
  });

  it('jumps to topics, sections (re-reading coords after expand), and quests', () => {
    const { ui, controller, calls } = createHarness({
      onExpandTopic: (_topicId, state) => {
        state.data.topics[0].sections[0].x = 555;
        state.data.topics[0].sections[0].y = 666;
      },
    });

    controller.jumpToTopic('missing-topic');
    controller.jumpToSection('missing-section');
    controller.jumpToQuest('missing-quest');
    assert.equal(calls.selectTarget.length, 0);

    controller.jumpToTopic('topic-db');
    assert.deepEqual(calls.selectTarget.at(-1), {
      target: { type: 'topic', id: 'topic-db' },
      resetTab: true,
    });
    assert.deepEqual(calls.focusTopic, ['topic-db']);

    controller.jumpToSection('topic-db__0_tx', {
      notePath: 'Databases/Postgres Vacuum.md',
      heading: 'Dead Tuples',
    });
    assert.deepEqual(calls.expandTopic, ['topic-db']);
    assert.deepEqual(calls.focusNode.at(-1), {
      x: 555,
      y: 666,
      scale: CAMERA_CONFIG.sectionFocusScale,
    });
    assert.equal(ui.inspectorTab, 'notes');
    assert.equal(ui.activeNotePath, 'Databases/Postgres Vacuum.md');
    assert.equal(ui.highlightedHeading, 'Dead Tuples');

    controller.jumpToQuest('sq-1-deadlock', {
      notePath: '- Side Quests/Postgres Deadlock/Lock Graph.md',
    });
    assert.deepEqual(calls.focusNode.at(-1), {
      x: 420,
      y: -180,
      scale: CAMERA_CONFIG.questFocusScale,
    });
    assert.equal(ui.inspectorTab, 'notes');
    assert.equal(ui.activeNotePath, '- Side Quests/Postgres Deadlock/Lock Graph.md');
    assert.equal(ui.highlightedHeading, null);
  });

  it('jumps to search entries with and without opening matched notes', () => {
    const { ui, controller, calls } = createHarness();
    const index = createRoadmapSearchIndex(ui.data);
    const topicEntry = index.entries.find(entry => entry.kind === 'topic');
    const sectionEntry = index.entries.find(entry => entry.kind === 'section');
    const questEntry = index.entries.find(entry => entry.kind === 'quest');
    assert.ok(topicEntry && sectionEntry && questEntry);

    controller.jumpToSearchEntry({ entry: topicEntry });
    assert.deepEqual(calls.focusTopic, ['topic-db']);

    controller.jumpToSearchEntry({
      entry: sectionEntry,
      matchHint: { kind: 'note', text: 'Dead Tuples' },
      openMatchedNote: false,
    });
    assert.equal(ui.inspectorTab, 'roadmap');
    assert.equal(ui.activeNotePath, null);

    controller.jumpToSearchEntry({
      entry: sectionEntry,
      matchHint: { kind: 'note', text: 'Vacuum Guide' },
      openMatchedNote: true,
    });
    assert.equal(ui.inspectorTab, 'notes');
    assert.equal(ui.activeNotePath, 'Databases/Postgres Vacuum.md');
    assert.equal(ui.highlightedHeading, 'Dead Tuples');

    controller.jumpToSearchEntry({
      entry: sectionEntry,
      matchHint: { kind: 'note', text: 'Postgres Vacuum' },
      openMatchedNote: true,
    });
    assert.equal(ui.inspectorTab, 'notes');
    assert.equal(ui.activeNotePath, 'Databases/Postgres Vacuum.md');
    assert.equal(ui.highlightedHeading, null);

    controller.jumpToSearchEntry({
      entry: sectionEntry,
      matchHint: { kind: 'item', text: 'Snapshot Isolation' },
      openMatchedNote: true,
    });
    assert.equal(ui.inspectorTab, 'roadmap');
    assert.equal(ui.activeNotePath, null);

    controller.jumpToSearchEntry({
      entry: questEntry,
      matchHint: { kind: 'note', text: 'Wait-For Cycles' },
      openMatchedNote: true,
    });
    assert.equal(ui.inspectorTab, 'notes');
    assert.equal(ui.activeNotePath, '- Side Quests/Postgres Deadlock/Lock Graph.md');
    assert.equal(ui.highlightedHeading, 'Wait-For Cycles');
    assert.deepEqual(calls.focusNode.at(-1), {
      x: 420,
      y: -180,
      scale: CAMERA_CONFIG.questFocusScale,
    });
  });
});
