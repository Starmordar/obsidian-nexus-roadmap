import type {
  ComputedLayoutMetrics,
  LayoutBounds,
  LayoutDistributionVia,
  LayoutQuestGuide,
  LayoutSilkscreenZone,
  LayoutTrunkStyle,
  LayoutTrunkTrace,
  Point2D,
} from '../model/roadmap-types.ts';

interface LayoutExecutionOptions {
  previousRegime?: string | null;
}

export type {
  ComputedLayoutMetrics,
  LayoutBounds,
  LayoutDistributionVia,
  LayoutExecutionOptions,
  LayoutQuestGuide,
  LayoutSilkscreenZone,
  LayoutTrunkStyle,
  LayoutTrunkTrace,
  Point2D,
};
