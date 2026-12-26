import type { ComputedLayoutMetrics } from '../model/roadmap-types.ts';

const TOPIC_HUB_W = 144;
const TOPIC_HUB_H = 136;
const TOPIC_HUB_TAB_H = 17;
const TOPIC_ICON_SCALE = 1.04;
const TOPIC_ICON_OFFSET_Y = -63;
const TOPIC_LABEL_Y = 50;

const TOPIC_RING_MIN_R = 480;
const TOPIC_RING_MAX_R = 830;
const TOPIC_RING_R = 680;
const SEC_RING_INNER_R = 960;
const SEC_RING_OUTER_R = 1130;
const DEFAULT_OUTER_ORBIT_R = 1380;

const PILL_W = 200;
const PILL_H = 56;
const PILL_ROW_GAP = 20;
const PILL_COL_GAP = 36;
const SPINE_CH_V = 36;
const SPINE_CH_H = 32;
const HUB_MIN_GAP = 26;
const HUB_PILL_GAP = 18;
const FOREIGN_PILL_GAP = 40;
const CLUSTER_WEDGE_MARGIN = 52;
const SEC_LEAD_CLEARANCE = 96;

const CENTER_HUB_RADIUS = 86;
const CENTER_ICON_SCALE = 1.68;

const DEFAULT_ACTIVE_QUEST_ANGLES = [
  -Math.PI * 0.22,
  -Math.PI * 0.62,
  Math.PI * 0.18,
  Math.PI * 0.72,
];

const DEFAULT_COMPLETED_QUEST_ANGLES = [
  Math.PI * 0.44,
  Math.PI * 0.56,
  Math.PI * 0.84,
];

const DEFAULT_LAYOUT_METRICS: ComputedLayoutMetrics = {
  topicRingR: TOPIC_RING_R,
  topicMinR: TOPIC_RING_MIN_R,
  topicMaxR: TOPIC_RING_MAX_R,
  secGuideR: 1045,
  outerOrbitR: DEFAULT_OUTER_ORBIT_R,
  completedRimR: DEFAULT_OUTER_ORBIT_R,
  maxRadius: DEFAULT_OUTER_ORBIT_R + 140,
};

const CAMERA_CONFIG = {
  initialScale: 0.34,
  minScale: 0.08,
  maxScale: 2.4,
  resetMinScale: 0.09,
  resetMaxScale: 0.48,
  resetViewportFill: 0.96,
  zoomInFactor: 1.18,
  zoomOutFactor: 0.85,
  defaultFocusScale: 0.78,
  sectionFocusScale: 0.92,
  questFocusScale: 0.9,
  topicFocusPadding: 44,
  fallbackWidth: 800,
  fallbackHeight: 600,
};

const TOOLTIP_CONFIG = {
  cursorPadding: 14,
  estimatedWidth: 270,
  estimatedHeight: 120,
  edgeInset: 8,
};

const DRAWER_RESIZE_CONFIG = {
  defaultWidth: 440,
  minWidth: 300,
  responsiveMaxRatio: 0.4,
  maxWorkspaceRatio: 0.78,
  minCanvasWidth: 220,
};

const VAULT_REFRESH_DEBOUNCE_MS = 250;
const HEADING_SCROLL_DELAY_MS = 60;

export {
  CAMERA_CONFIG,
  CENTER_HUB_RADIUS,
  CENTER_ICON_SCALE,
  CLUSTER_WEDGE_MARGIN,
  DEFAULT_ACTIVE_QUEST_ANGLES,
  DEFAULT_COMPLETED_QUEST_ANGLES,
  DEFAULT_LAYOUT_METRICS,
  DEFAULT_OUTER_ORBIT_R,
  DRAWER_RESIZE_CONFIG,
  FOREIGN_PILL_GAP,
  HEADING_SCROLL_DELAY_MS,
  HUB_MIN_GAP,
  HUB_PILL_GAP,
  PILL_COL_GAP,
  PILL_H,
  PILL_ROW_GAP,
  PILL_W,
  SEC_LEAD_CLEARANCE,
  SEC_RING_INNER_R,
  SEC_RING_OUTER_R,
  SPINE_CH_H,
  SPINE_CH_V,
  TOOLTIP_CONFIG,
  TOPIC_HUB_H,
  TOPIC_HUB_TAB_H,
  TOPIC_HUB_W,
  TOPIC_ICON_OFFSET_Y,
  TOPIC_ICON_SCALE,
  TOPIC_LABEL_Y,
  TOPIC_RING_MAX_R,
  TOPIC_RING_MIN_R,
  TOPIC_RING_R,
  VAULT_REFRESH_DEBOUNCE_MS,
};
