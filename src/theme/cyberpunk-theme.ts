import {
  buildElementBadgeSvg,
  buildTopicSerial,
} from '../format/build-element-badge-svg.ts';
import {
  buildPcbRibbonStrands,
  buildPcbTracePoints,
} from '../layout/build-pcb-trace.ts';
import {
  buildChamferRectPath,
  buildCyberCoreFramePath,
  buildCyberCoreHousingPath,
  buildCyberHexPath,
  buildCyberPerkInnerPath,
  buildCyberPerkTabPath,
  buildCyberRhombusPath,
} from '../layout/build-svg-shapes.ts';
import type { StatusTheme, TrunkRibbonProfile } from '../model/roadmap-types.ts';

import type {
  ActiveQuestHaloOptions,
  CompletedQuestHaloOptions,
  GraphTheme,
  OuterOrbitBackdropOptions,
  QuestTetherRenderOptions,
  StatusThemeOptions,
  TopicHubDecorationsOptions,
  TrunkConnectorRenderOptions,
} from './theme-types.ts';

const CYBERPUNK_REVIEW_THEME: StatusTheme = {
  key: 'review',
  border: '#fcee0a',
  fill: '#26210f',
  text: '#fdf8b4',
  art: '#fcee0a',
  bar: '#fcee0a',
  trace: '#fcee0a',
  dashed: false,
};

function getCyberpunkStatusTheme({
  done,
  total,
  needsReview = false,
  isNice = false,
  isTopicHub = false,
}: StatusThemeOptions): StatusTheme {
  if (needsReview) return CYBERPUNK_REVIEW_THEME;

  if (total === 0) {
    return {
      key: 'unmapped',
      border: isNice ? '#7c63a8' : '#414868',
      fill: isNice ? '#1e1a2e' : '#1a1b26',
      text: isNice ? '#9d8cc2' : '#565f89',
      art: isNice ? '#9d7cd8' : '#565f89',
      bar: isNice ? '#7c63a8' : '#414868',
      trace: isNice ? '#5c4980' : '#2f3549',
      dashed: true,
    };
  }

  if (done === 0) {
    if (isTopicHub && !isNice) {
      return {
        key: 'not_started',
        border: '#7aa2f7',
        fill: '#1c2338',
        text: '#c0caf5',
        art: '#7aa2f7',
        bar: '#7aa2f7',
        trace: '#5e81c9',
        dashed: false,
      };
    }

    return {
      key: 'not_started',
      border: isNice ? '#9d7cd8' : '#565f89',
      fill: isNice ? '#241e38' : '#24283b',
      text: isNice ? '#d5c6fb' : '#a9b1d6',
      art: isNice ? '#bb9af7' : '#787c99',
      bar: isNice ? '#9d7cd8' : '#565f89',
      trace: isNice ? '#7c63a8' : '#3b4261',
      dashed: false,
    };
  }

  if (done === total) {
    return {
      key: 'completed',
      border: '#9ece6a',
      fill: isNice ? '#1f242c' : '#1c2621',
      text: '#c0caf5',
      art: '#9ece6a',
      bar: '#9ece6a',
      trace: '#9ece6a',
      dashed: false,
    };
  }

  return {
    key: 'in_progress',
    border: isNice ? '#bb9af7' : '#7dcfff',
    fill: isNice ? '#282040' : '#1c2638',
    text: '#c0caf5',
    art: isNice ? '#bb9af7' : '#7dcfff',
    bar: isNice ? '#bb9af7' : '#7dcfff',
    trace: isNice ? '#bb9af7' : '#7dcfff',
    dashed: false,
  };
}

const UNIFORM_TRUNK_RIBBON_PROFILE: TrunkRibbonProfile = {
  offsets: [-8, -4, 0, 4, 8],
  weights: [0.76, 0.9, 1, 0.9, 0.76],
  backingWidth: 20,
};

/**
 * Returns a uniform 5-strand PCB ribbon bus profile across all core-to-topic trunks
 * so every domain shares consistent Cyberpunk wiring geometry.
 */
function getCyberpunkTrunkRibbonProfile(): TrunkRibbonProfile {
  return UNIFORM_TRUNK_RIBBON_PROFILE;
}

function buildCyberpunkOuterOrbitBackdrop({
  outerOrbitR,
  completedRimR,
  highlightOuterOrbit,
  isTopicFocused,
  outerOrbitArcId,
}: OuterOrbitBackdropOptions): string {
  const strokeWidth = highlightOuterOrbit ? 2.2 : 1.3;
  const ringOpacity = highlightOuterOrbit ? 0.85 : isTopicFocused ? 0.16 : 0.35;
  const rimOpacity = highlightOuterOrbit ? 0.55 : isTopicFocused ? 0.1 : 0.24;
  const labelOpacity = highlightOuterOrbit ? 0.95 : isTopicFocused ? 0.2 : 0.5;
  const ticks = buildOrbitCoordinateTicks(outerOrbitR, ringOpacity);

  const secondaryRim =
    completedRimR > outerOrbitR
      ? `<circle cx="0" cy="0" r="${completedRimR}" fill="none" stroke="#9ece6a" stroke-width="1.1" stroke-dasharray="2,16" opacity="${rimOpacity}"/>`
      : '';

  return `
    <g pointer-events="none">
      <circle cx="0" cy="0" r="${outerOrbitR}" fill="none" stroke="#2ac3de" stroke-width="${strokeWidth}" stroke-dasharray="10,12" opacity="${ringOpacity}"/>
      ${secondaryRim}
      ${ticks}
      <text fill="#7dcfff" opacity="${labelOpacity}" font-family="'Nexus JetBrains Mono', 'JetBrains Mono', monospace" font-size="15" letter-spacing="6">
        <textPath href="#${outerOrbitArcId}" startOffset="50%" text-anchor="middle">OUTER ORBIT // SIDE QUESTS</textPath>
      </text>
    </g>
  `;
}

function buildOrbitCoordinateTicks(radius: number, opacity: number): string {
  const tickCount = 24;
  const parts: string[] = [];

  for (let i = 0; i < tickCount; i++) {
    const angle = (i / tickCount) * Math.PI * 2;
    const isMajor = i % 6 === 0;
    const inner = radius - (isMajor ? 10 : 5);
    const outer = radius + (isMajor ? 10 : 5);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    parts.push(
      `<line x1="${(cos * inner).toFixed(1)}" y1="${(sin * inner).toFixed(1)}" x2="${(cos * outer).toFixed(1)}" y2="${(sin * outer).toFixed(1)}" stroke="#2ac3de" stroke-width="${isMajor ? 1.4 : 0.9}" opacity="${(opacity * (isMajor ? 0.9 : 0.55)).toFixed(2)}"/>`,
    );
  }

  return parts.join('');
}

function buildCyberpunkTrunkConnector({
  from,
  to,
  sizeNorm,
  isStubTopic,
  color,
  strokeWidth,
  baseOpacity,
  dashArray,
  filterAttr,
}: TrunkConnectorRenderOptions): string {
  const profile = getCyberpunkTrunkRibbonProfile();
  const ribbon = buildPcbRibbonStrands({
    from,
    to,
    offsets: profile.offsets,
  });

  const backing = `<polyline class="cr-pcb-trace" points="${ribbon.center}" fill="none" stroke="#16161e" stroke-width="${profile.backingWidth}" stroke-linejoin="miter" stroke-opacity="${(baseOpacity * 0.65).toFixed(2)}"/>`;
  const wires = ribbon.strands
    .map((points, idx) => {
      const opacity = Math.min(1, baseOpacity * (profile.weights[idx] ?? 1)).toFixed(2);
      const dashAttr = dashArray ? `stroke-dasharray="${dashArray}"` : '';
      return `<polyline class="cr-pcb-trace" points="${points}" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linejoin="miter" ${dashAttr} stroke-opacity="${opacity}" ${filterAttr}/>`;
    })
    .join('');

  return backing + wires;
}

function buildCyberpunkQuestTether({
  from,
  to,
  stroke,
  opacity,
}: QuestTetherRenderOptions): string {
  const points = buildPcbTracePoints(from, to);

  return `<polyline class="cr-pcb-trace" points="${points}" fill="none" stroke="${stroke}" stroke-width="1.6" stroke-dasharray="6,7" stroke-opacity="${opacity}"/>`;
}

function buildCyberpunkTopicHubDecorations({
  width,
  borderColor,
  hasReview,
}: TopicHubDecorationsOptions): string {
  return `
    <g fill="${borderColor}" opacity="${hasReview ? 0.78 : 0.45}" pointer-events="none">
      <rect x="${-width / 2 - 4}" y="-14" width="4" height="3" />
      <rect x="${-width / 2 - 4}" y="-6" width="4" height="3" />
      <rect x="${-width / 2 - 4}" y="2" width="4" height="3" />
      <rect x="${width / 2}" y="-14" width="4" height="3" />
      <rect x="${width / 2}" y="-6" width="4" height="3" />
      <rect x="${width / 2}" y="2" width="4" height="3" />
    </g>
  `;
}

function buildCyberpunkActiveQuestHalo({
  accentColor,
  isNew,
}: ActiveQuestHaloOptions): string {
  const groupOpacity = isNew ? 0.35 : 0.72;

  return `
    <g pointer-events="none" opacity="${groupOpacity}">
      <ellipse cx="0" cy="0" rx="54" ry="30" transform="rotate(-22)" fill="none" stroke="${accentColor}" stroke-width="1" stroke-dasharray="2,5.5" stroke-opacity="0.55"/>
      <path d="M -56,-29 Q -56,-24 -51,-24 Q -56,-24 -56,-19 Q -56,-24 -61,-24 Q -56,-24 -56,-29 Z" fill="${accentColor}" opacity="0.78"/>
      <path d="M 59,-11.5 Q 59,-8 62.5,-8 Q 59,-8 59,-4.5 Q 59,-8 55.5,-8 Q 59,-8 59,-11.5 Z" fill="${accentColor}" opacity="0.68"/>
      <circle cx="-64" cy="18" r="1.2" fill="${accentColor}" opacity="0.48"/>
      <circle cx="66" cy="-26" r="1.2" fill="${accentColor}" opacity="0.48"/>
      <circle cx="52" cy="24" r="1.2" fill="${accentColor}" opacity="0.52"/>
      <circle cx="-42" cy="-34" r="1.1" fill="${accentColor}" opacity="0.45"/>
    </g>
  `;
}

function buildCyberpunkCompletedQuestHalo({
  accentColor,
  secondaryColor,
}: CompletedQuestHaloOptions): string {
  return `
    <g pointer-events="none">
      <ellipse cx="0" cy="0" rx="50" ry="17" transform="rotate(-30)" fill="none" stroke="${accentColor}" stroke-width="1.15" stroke-opacity="0.48"/>
      <ellipse cx="0" cy="0" rx="50" ry="17" transform="rotate(30)" fill="none" stroke="${secondaryColor}" stroke-width="1.05" stroke-dasharray="5,5" stroke-opacity="0.42"/>
      <circle class="cr-orbit-dot" cx="43.3" cy="-25" r="2.8" fill="${accentColor}"/>
      <circle class="cr-orbit-dot" cx="-43.3" cy="-25" r="2.4" fill="${secondaryColor}"/>
    </g>
  `;
}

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
  palette: {
    getStatusTheme: getCyberpunkStatusTheme,
    getTrunkRibbonProfile: getCyberpunkTrunkRibbonProfile,
    glows: {
      cyan: { color: '#7dcfff', opacity: 0.32, stdDeviation: 3.5 },
      emerald: { color: '#9ece6a', opacity: 0.42, stdDeviation: 4.5 },
      violet: { color: '#bb9af7', opacity: 0.38, stdDeviation: 3.8 },
      yellow: { color: '#fcee0a', opacity: 0.5, stdDeviation: 5.5 },
    },
    canvas: {
      guideRing: '#3b4261',
      guideRingInner: '#2f3549',
      outerOrbit: '#2ac3de',
      completedRim: '#9ece6a',
      outerOrbitLabel: '#7dcfff',
      traceBacking: '#16161e',
      junctionFill: '#1a1b26',
    },
    center: {
      fill: '#1c2638',
      innerFill: '#242b42',
      stroke: '#7dcfff',
      outerStroke: '#566b8f',
      iconColor: '#7dcfff',
    },
    hub: {
      selectedStroke: '#7dcfff',
      serialDefault: '#787c99',
      serialReview: '#d9c809',
      barTrack: '#16161e',
      revBadgeBg: '#2b2511',
      revBadgeStroke: '#fcee0a',
      revBadgeText: '#fcee0a',
      collapseBg: '#1a1b26',
      collapseBorder: '#3b4261',
      collapseReviewBorder: '#fcee0a',
      collapseCollapsedText: '#7dcfff',
      collapseText: '#c0caf5',
    },
    pill: {
      selectedStroke: '#7dcfff',
      barTrack: '#16161e',
      niceStripe: '#bb9af7',
      numChipBg: '#16161e',
      optChipBg: '#241e38',
      optChipBorder: '#bb9af7',
      optChipText: '#bb9af7',
      revBadgeBg: '#2b2511',
      revBadgeStroke: '#fcee0a',
      revBadgeText: '#fcee0a',
      emptyNiceFrac: '#9d7cd8',
      emptyDefaultFrac: '#565f89',
    },
    quest: {
      activeAccent: '#7dcfff',
      newAccent: '#9aa5ce',
      newFrameStroke: '#565f89',
      completedAccent: '#9ece6a',
      completedSecondaryOrbit: '#7dcfff',
      reviewAccent: '#fcee0a',
      activeFill: '#1c2638',
      completedFill: '#16241d',
      reviewFill: '#26210f',
      innerFill: '#1a1b26',
      labelBg: '#1a1b26',
      completedLabelBg: '#161b22',
      labelBorder: '#3b4261',
      labelText: '#c0caf5',
      labelReviewText: '#fdf8b4',
      barTrack: '#16161e',
      selectedStroke: '#7dcfff',
      tetherDefault: '#2ac3de',
      tetherReview: '#fcee0a',
    },
  },
  labels: {
    outerOrbitArc: 'OUTER ORBIT // SIDE QUESTS',
    coreKicker: 'NEURAL MAP // CORE',
    doneQuestTag: '★ DONE',
    newQuestTag: 'NEW',
    stubText: 'STUB',
    reviewTag: 'REVIEW',
    requiredTag: 'REQ',
    optionalTag: 'OPT',
    requiredLabel: 'Required',
    optionalLabel: 'Optional',
  },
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
