import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { calculateGraphLayout } from '../src/layout/calculate-graph-layout.ts';
import type { VaultRoadmapData } from '../src/model/roadmap-types.ts';
import { CYBERPUNK_THEME } from '../src/theme/cyberpunk-theme.ts';
import {
  DEFAULT_THEME,
  DEFAULT_THEME_ID,
  getAvailableThemes,
  getThemeById,
  registerTheme,
} from '../src/theme/theme-registry.ts';
import type { GraphTheme } from '../src/theme/theme-types.ts';

describe('theme-registry & GraphTheme contract', () => {
  it('resolves the default cyberpunk theme and falls back safely for unknown ids', () => {
    assert.equal(DEFAULT_THEME_ID, 'cyberpunk');
    assert.equal(DEFAULT_THEME.id, 'cyberpunk');
    assert.equal(getThemeById('cyberpunk'), CYBERPUNK_THEME);
    assert.equal(getThemeById('nonexistent-theme'), CYBERPUNK_THEME);
    assert.equal(getThemeById(undefined), CYBERPUNK_THEME);
    assert.deepEqual(
      getAvailableThemes().map(theme => theme.id),
      ['cyberpunk'],
    );
  });

  it('exposes consistent priority and review labels on the Cyberpunk theme', () => {
    assert.equal(CYBERPUNK_THEME.labels.reviewTag, 'REVIEW');
    assert.equal(CYBERPUNK_THEME.labels.requiredTag, 'REQ');
    assert.equal(CYBERPUNK_THEME.labels.optionalTag, 'OPT');
    assert.equal(CYBERPUNK_THEME.labels.requiredLabel, 'Required');
    assert.equal(CYBERPUNK_THEME.labels.optionalLabel, 'Optional');
  });

  it('produces valid geometry paths and SVG fragments for the built-in Cyberpunk theme', () => {
    assert.ok(CYBERPUNK_THEME.shapes.centerOuterFrame(136).startsWith('M '));
    assert.ok(!CYBERPUNK_THEME.shapes.centerOuterFrame(136).includes('NaN'));
    assert.ok(CYBERPUNK_THEME.shapes.centerMainFrame(136).startsWith('M '));
    assert.ok(!CYBERPUNK_THEME.shapes.centerMainFrame(136).includes('NaN'));
    assert.ok(CYBERPUNK_THEME.shapes.centerInnerFrame(136).startsWith('M '));
    assert.ok(!CYBERPUNK_THEME.shapes.centerInnerFrame(136).includes('NaN'));
    assert.ok(CYBERPUNK_THEME.shapes.topicHubFrame({ width: 144, height: 112, tabHeight: 17 }).startsWith('M '));
    assert.ok(CYBERPUNK_THEME.shapes.sectionPillFrame({ width: 200, height: 56 }).startsWith('M '));
    assert.ok(CYBERPUNK_THEME.shapes.completedQuestFrame(36).startsWith('M '));

    const trunkSvg = CYBERPUNK_THEME.renderers.buildTrunkConnector({
      from: { x: 0, y: 0 },
      to: { x: 300, y: 200 },
      sizeNorm: 0.5,
      isStubTopic: false,
      color: '#7dcfff',
      strokeWidth: 1.5,
      baseOpacity: 0.85,
      dashArray: '',
      filterAttr: '',
    });
    assert.ok(trunkSvg.includes('<polyline'));
    assert.ok(!trunkSvg.includes('NaN'));
  });

  it('propagates a custom registered theme palette into layout bus traces', () => {
    const customTheme: GraphTheme = {
      ...CYBERPUNK_THEME,
      id: 'test-fantasy-stub',
      name: 'Test Fantasy',
      cssClass: 'cr-theme-test-fantasy',
      palette: {
        ...CYBERPUNK_THEME.palette,
        getStatusTheme: () => ({
          key: 'in_progress',
          border: '#e0af68',
          fill: '#1e1928',
          text: '#f5e9d3',
          art: '#e0af68',
          bar: '#e0af68',
          trace: '#d4a359',
          dashed: false,
        }),
      },
    };

    registerTheme(customTheme);
    assert.equal(getThemeById('test-fantasy-stub').name, 'Test Fantasy');

    const data: VaultRoadmapData = {
      topics: [
        {
          id: 'topic-alchemy',
          label: 'Alchemy',
          shortLabel: 'ALCHEMY',
          serial: 'ARC_01',
          folder: 'Alchemy',
          sourcePath: 'Alchemy/- Roadmap.md',
          hasRoadmapFile: true,
          sections: [
            {
              id: 'topic-alchemy__0_potions',
              topicId: 'topic-alchemy',
              label: 'Potions',
              rawHeading: 'Potions',
              priority: 'required',
              sourcePath: 'Alchemy/- Roadmap.md',
              items: [
                {
                  done: true,
                  partTag: '',
                  title: 'Brew Elixir',
                  details: '',
                  isDense: false,
                  links: [],
                },
                {
                  done: false,
                  partTag: '',
                  title: 'Distill Mana',
                  details: '',
                  isDense: false,
                  links: [],
                },
              ],
              linkedNotes: [],
              needsReview: false,
              x: 0,
              y: 0,
            },
          ],
          angle: 0,
          x: 0,
          y: 0,
        },
      ],
      sideQuests: [],
    };

    calculateGraphLayout(data, new Set(), customTheme);
    const traces = data.topics[0].busTraces ?? [];
    assert.ok(traces.length > 0);
    assert.equal(traces[0].color, '#d4a359');
  });
});
