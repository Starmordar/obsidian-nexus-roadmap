import type {
  Point2D,
  StatusTheme,
  TrunkRibbonProfile,
} from '../model/roadmap-types.ts';

interface StatusThemeOptions {
  done: number;
  total: number;
  needsReview?: boolean;
  isNice?: boolean;
  isTopicHub?: boolean;
}

interface ThemeFonts {
  display: string;
  body: string;
  mono: string;
}

interface ThemeGlowTokens {
  cyan: { color: string; opacity: number; stdDeviation: number };
  emerald: { color: string; opacity: number; stdDeviation: number };
  violet: { color: string; opacity: number; stdDeviation: number };
  yellow: { color: string; opacity: number; stdDeviation: number };
}

interface ThemePalette {
  getStatusTheme: (options: StatusThemeOptions) => StatusTheme;
  getTrunkRibbonProfile: (sizeNorm: number, isStub: boolean) => TrunkRibbonProfile;
  glows: ThemeGlowTokens;
  canvas: {
    guideRing: string;
    guideRingInner: string;
    outerOrbit: string;
    completedRim: string;
    outerOrbitLabel: string;
    traceBacking: string;
    junctionFill: string;
  };
  center: {
    fill: string;
    innerFill: string;
    stroke: string;
    outerStroke: string;
    iconColor: string;
  };
  hub: {
    selectedStroke: string;
    serialDefault: string;
    serialReview: string;
    barTrack: string;
    revBadgeBg: string;
    revBadgeStroke: string;
    revBadgeText: string;
    collapseBg: string;
    collapseBorder: string;
    collapseReviewBorder: string;
    collapseCollapsedText: string;
    collapseText: string;
  };
  pill: {
    selectedStroke: string;
    barTrack: string;
    niceStripe: string;
    numChipBg: string;
    optChipBg: string;
    optChipBorder: string;
    optChipText: string;
    revBadgeBg: string;
    revBadgeStroke: string;
    revBadgeText: string;
    emptyNiceFrac: string;
    emptyDefaultFrac: string;
  };
  quest: {
    activeAccent: string;
    newAccent: string;
    newFrameStroke: string;
    completedAccent: string;
    completedSecondaryOrbit: string;
    reviewAccent: string;
    activeFill: string;
    completedFill: string;
    reviewFill: string;
    innerFill: string;
    labelBg: string;
    completedLabelBg: string;
    labelBorder: string;
    labelText: string;
    labelReviewText: string;
    barTrack: string;
    selectedStroke: string;
    tetherDefault: string;
    tetherReview: string;
  };
}

interface ThemeLabels {
  outerOrbitArc: string;
  coreKicker: string;
  doneQuestTag: string;
  newQuestTag: string;
  stubText: string;
  reviewTag: string;
  requiredTag: string;
  optionalTag: string;
  requiredLabel: string;
  optionalLabel: string;
}

interface ThemeShapes {
  centerOuterFrame: (radius: number) => string;
  centerMainFrame: (radius: number) => string;
  centerInnerFrame: (radius: number) => string;
  topicHubFrame: (options: { width: number; height: number; tabHeight: number }) => string;
  topicHubInnerFrame: (options: { width: number; height: number }) => string;
  sectionPillFrame: (options: { width: number; height: number }) => string;
  activeQuestFrame: (radius: number) => string;
  activeQuestInnerFrame: (radius: number) => string;
  completedQuestFrame: (radius: number) => string;
  completedQuestInnerFrame: (radius: number) => string;
  questBadgeChip: (options: { width: number; height: number; cut?: number }) => string;
  buildFallbackBadgeSvg: (name: string) => string;
  buildTopicSerial: (folderName: string) => string;
}

interface TrunkConnectorRenderOptions {
  from: Point2D;
  to: Point2D;
  sizeNorm: number;
  isStubTopic: boolean;
  color: string;
  strokeWidth: number;
  baseOpacity: number;
  dashArray: string;
  filterAttr: string;
}

interface QuestTetherRenderOptions {
  from: Point2D;
  to: Point2D;
  stroke: string;
  opacity: number;
}

interface OuterOrbitBackdropOptions {
  outerOrbitR: number;
  completedRimR: number;
  highlightOuterOrbit: boolean;
  isTopicFocused: boolean;
  outerOrbitArcId: string;
}

interface TopicHubDecorationsOptions {
  width: number;
  height: number;
  borderColor: string;
  hasReview: boolean;
}

interface ActiveQuestHaloOptions {
  accentColor: string;
  isNew: boolean;
}

interface CompletedQuestHaloOptions {
  accentColor: string;
  secondaryColor: string;
}

interface ThemeRenderers {
  buildOuterOrbitBackdrop: (options: OuterOrbitBackdropOptions) => string;
  buildTrunkConnector: (options: TrunkConnectorRenderOptions) => string;
  buildQuestTether: (options: QuestTetherRenderOptions) => string;
  buildTopicHubDecorations: (options: TopicHubDecorationsOptions) => string;
  buildActiveQuestHalo: (options: ActiveQuestHaloOptions) => string;
  buildCompletedQuestHalo: (options: CompletedQuestHaloOptions) => string;
}

interface GraphTheme {
  id: string;
  name: string;
  description: string;
  cssClass: string;
  fonts: ThemeFonts;
  palette: ThemePalette;
  labels: ThemeLabels;
  shapes: ThemeShapes;
  renderers: ThemeRenderers;
}

export type {
  ActiveQuestHaloOptions,
  CompletedQuestHaloOptions,
  GraphTheme,
  OuterOrbitBackdropOptions,
  QuestTetherRenderOptions,
  StatusThemeOptions,
  ThemeFonts,
  ThemeGlowTokens,
  ThemeLabels,
  ThemePalette,
  ThemeRenderers,
  ThemeShapes,
  TopicHubDecorationsOptions,
  TrunkConnectorRenderOptions,
};
