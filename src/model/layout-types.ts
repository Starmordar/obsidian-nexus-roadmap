import type { StatusKey } from './vault-types.ts';

interface Point2D {
  x: number;
  y: number;
}

type LayoutTrunkStyle = 'ribbon5' | 'bundle3' | 'single';

interface LayoutBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

interface LayoutTrunkTrace {
  id: string;
  points: Point2D[];
  color: string;
  statusKey: StatusKey;
  isReview: boolean;
  dashed?: boolean;
  style: LayoutTrunkStyle;
  width?: number;
  topicIds: string[];
}

interface LayoutDistributionVia {
  id: string;
  x: number;
  y: number;
  color: string;
  statusKey: StatusKey;
  isReview: boolean;
  topicIds: string[];
}

interface LayoutSilkscreenZone {
  id: string;
  topicId?: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  dashed?: boolean;
}

type LayoutQuestGuide =
  | { kind: 'orbit'; cx: number; cy: number; radius: number; label?: string }
  | { kind: 'rail'; x1: number; x2: number; y: number; label?: string };

interface ComputedLayoutMetrics {
  topicRingR: number;
  topicMinR: number;
  topicMaxR: number;
  secGuideR: number;
  outerOrbitR: number;
  completedRimR: number;
  maxRadius: number;
  regime?: string;
  computeMs?: number;
  bounds?: LayoutBounds;
  corePos?: Point2D;
  trunkTraces?: LayoutTrunkTrace[];
  distributionVias?: LayoutDistributionVia[];
  silkscreenZones?: LayoutSilkscreenZone[];
  questGuides?: LayoutQuestGuide[];
}

export type {
  ComputedLayoutMetrics,
  LayoutBounds,
  LayoutDistributionVia,
  LayoutQuestGuide,
  LayoutSilkscreenZone,
  LayoutTrunkStyle,
  LayoutTrunkTrace,
  Point2D,
};
