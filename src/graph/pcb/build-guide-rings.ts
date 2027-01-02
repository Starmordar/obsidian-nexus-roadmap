import { Container, Graphics } from 'pixi.js';

import type { ComputedLayoutMetrics } from '../../model/roadmap-types.ts';
import type { GraphTheme } from '../../theme/theme-types.ts';
import { drawDashedCircle } from '../draw/draw-dashed-shapes.ts';
import { parseHexColor } from '../draw/parse-graph-geometry.ts';

const RECTILINEAR_REGIME_RE =
  /KERNEL|DUAL_WING|QUAD_DIE|BACKPLANE|MOTHERBOARD|BUS|SHELF|GRID|MATRIX|CORRIDOR|LANE/i;

function buildGuideRingsLayer(metrics: ComputedLayoutMetrics, theme: GraphTheme): Container {
  const container = new Container({
    alpha: 0.42,
    eventMode: 'none',
    interactiveChildren: false,
  });

  if (!shouldRenderRadialGuideRings(metrics)) return container;

  const { x: cx, y: cy } = metrics.corePos ?? { x: 0, y: 0 };
  const g = new Graphics({ eventMode: 'none' });
  const guideColor = parseHexColor(theme.palette.canvas.guideRing);
  const innerColor = parseHexColor(theme.palette.canvas.guideRingInner);

  if (metrics.topicMaxR - metrics.topicMinR > 24) {
    drawDashedCircle(
      g,
      { cx, cy, radius: metrics.topicMinR },
      { color: guideColor, width: 1.2, alpha: 0.65, dash: 4, gap: 12 },
    );
    drawDashedCircle(
      g,
      { cx, cy, radius: metrics.topicMaxR },
      { color: guideColor, width: 1.4, alpha: 0.85, dash: 6, gap: 10 },
    );
  } else if (metrics.topicRingR > 0) {
    drawDashedCircle(
      g,
      { cx, cy, radius: metrics.topicRingR },
      { color: guideColor, width: 1.5, alpha: 1, dash: 6, gap: 10 },
    );
  }

  if (metrics.secGuideR > 0) {
    drawDashedCircle(
      g,
      { cx, cy, radius: metrics.secGuideR },
      { color: innerColor, width: 1.2, alpha: 1, dash: 3, gap: 12 },
    );
  }

  container.addChild(g);
  return container;
}

function shouldRenderRadialGuideRings(metrics: ComputedLayoutMetrics): boolean {
  if (metrics.topicRingR <= 0 && metrics.topicMaxR <= 0) return false;
  if (metrics.questGuides?.some(guide => guide.kind === 'rail')) return false;
  if (metrics.regime && RECTILINEAR_REGIME_RE.test(metrics.regime)) return false;

  return true;
}

export { buildGuideRingsLayer };
