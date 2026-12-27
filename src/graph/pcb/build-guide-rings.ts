import { Container, Graphics } from 'pixi.js';

import type { ComputedLayoutMetrics } from '../../model/roadmap-types.ts';
import type { GraphTheme } from '../../theme/theme-types.ts';
import { drawDashedCircle } from '../draw/draw-dashed-shapes.ts';
import { parseHexColor } from '../draw/parse-graph-geometry.ts';

function buildGuideRingsLayer(metrics: ComputedLayoutMetrics, theme: GraphTheme): Container {
  const g = new Graphics({ eventMode: 'none' });
  const guideColor = parseHexColor(theme.palette.canvas.guideRing);
  const innerColor = parseHexColor(theme.palette.canvas.guideRingInner);

  if (metrics.topicMaxR - metrics.topicMinR > 24) {
    drawDashedCircle(
      g,
      { cx: 0, cy: 0, radius: metrics.topicMinR },
      { color: guideColor, width: 1.2, alpha: 0.65, dash: 4, gap: 12 },
    );
    drawDashedCircle(
      g,
      { cx: 0, cy: 0, radius: metrics.topicMaxR },
      { color: guideColor, width: 1.4, alpha: 0.85, dash: 6, gap: 10 },
    );
  } else {
    drawDashedCircle(
      g,
      { cx: 0, cy: 0, radius: metrics.topicRingR },
      { color: guideColor, width: 1.5, alpha: 1, dash: 6, gap: 10 },
    );
  }

  drawDashedCircle(
    g,
    { cx: 0, cy: 0, radius: metrics.secGuideR },
    { color: innerColor, width: 1.2, alpha: 1, dash: 3, gap: 12 },
  );

  return new Container({
    alpha: 0.42,
    eventMode: 'none',
    interactiveChildren: false,
    children: [g],
  });
}

export { buildGuideRingsLayer };
