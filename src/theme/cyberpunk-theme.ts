import {
  buildElementBadgeSvg,
  buildTopicSerial,
} from '../format/build-element-badge-svg.ts';
import {
  buildChamferRectPath,
  buildCyberCoreFramePath,
  buildCyberCoreHousingPath,
  buildCyberHexPath,
  buildCyberPerkInnerPath,
  buildCyberPerkTabPath,
  buildCyberRhombusPath,
} from '../layout/geometry/build-svg-shapes.ts';

import { CYBERPUNK_LABELS, CYBERPUNK_PALETTE } from './cyberpunk-palette.ts';
import {
  buildCyberpunkActiveQuestHalo,
  buildCyberpunkCompletedQuestHalo,
  buildCyberpunkOuterOrbitBackdrop,
  buildCyberpunkQuestTether,
  buildCyberpunkTopicHubDecorations,
  buildCyberpunkTrunkConnector,
} from './cyberpunk-renderers.ts';
import {
  CYBERPUNK_REVIEW_THEME,
  getCyberpunkStatusTheme,
  getCyberpunkTrunkRibbonProfile,
} from './cyberpunk-status.ts';
import type { GraphTheme } from './theme-types.ts';

const CYBERPUNK_THEME: GraphTheme = {
  id: 'cyberpunk',
  name: 'Cyberpunk 2077 (Tokyo Night)',
  description: 'Tokyo Night Storm × Cyberpunk 2077 neural PCB skill tree.',
  cssClass: 'cr-theme-cyberpunk',
  fonts: {
    display: "'Nexus Chakra Petch', 'Chakra Petch', sans-serif",
    body: "'Nexus Inter', 'Inter', sans-serif",
    mono: "'Nexus JetBrains Mono', 'JetBrains Mono', monospace",
  },
  palette: CYBERPUNK_PALETTE,
  labels: CYBERPUNK_LABELS,
  shapes: {
    centerOuterFrame: radius => buildCyberCoreHousingPath(radius + 20),
    centerMainFrame: radius => buildCyberCoreFramePath(radius),
    centerInnerFrame: radius => buildCyberCoreFramePath(radius + 10),
    topicHubFrame: ({ width, height, tabHeight }) =>
      buildCyberPerkTabPath({ width, height, tabHeight }),
    topicHubInnerFrame: ({ width, height }) =>
      buildCyberPerkInnerPath({ width, height, inset: 7, cut: 7 }),
    sectionPillFrame: ({ width, height }) =>
      buildChamferRectPath({ width, height, cut: 8 }),
    activeQuestFrame: radius => buildCyberRhombusPath(radius, 8),
    activeQuestInnerFrame: radius => buildCyberRhombusPath(radius, 6),
    completedQuestFrame: radius => buildCyberHexPath(radius),
    completedQuestInnerFrame: radius => buildCyberHexPath(radius),
    questBadgeChip: ({ width, height, cut = 4 }) =>
      buildChamferRectPath({ width, height, cut }),
    buildFallbackBadgeSvg: buildElementBadgeSvg,
    buildTopicSerial,
  },
  renderers: {
    buildOuterOrbitBackdrop: buildCyberpunkOuterOrbitBackdrop,
    buildTrunkConnector: buildCyberpunkTrunkConnector,
    buildQuestTether: buildCyberpunkQuestTether,
    buildTopicHubDecorations: buildCyberpunkTopicHubDecorations,
    buildActiveQuestHalo: buildCyberpunkActiveQuestHalo,
    buildCompletedQuestHalo: buildCyberpunkCompletedQuestHalo,
  },
};

export {
  CYBERPUNK_REVIEW_THEME,
  CYBERPUNK_THEME,
  getCyberpunkStatusTheme,
  getCyberpunkTrunkRibbonProfile,
};
