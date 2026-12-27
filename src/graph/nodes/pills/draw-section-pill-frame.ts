import { Graphics } from 'pixi.js';

import { PILL_H, PILL_W } from '../../../config/layout-config.ts';
import type { StatusTheme } from '../../../model/roadmap-types.ts';
import type { GraphTheme } from '../../../theme/theme-types.ts';
import { drawPolygonFrame, drawPolygonGlow } from '../../draw/draw-node-primitives.ts';
import { parseHexColor } from '../../draw/parse-graph-geometry.ts';

interface DrawSectionPillFrameOptions {
  frameVerts: number[];
  isNice: boolean;
  needsReview: boolean;
  contentLeft: number;
  barWidth: number;
  barFillWidth: number;
  statusTheme: StatusTheme;
  theme: GraphTheme;
}

function drawSectionPillFrame({
  frameVerts,
  isNice,
  needsReview,
  contentLeft,
  barWidth,
  barFillWidth,
  statusTheme,
  theme,
}: DrawSectionPillFrameOptions): Graphics {
  const { pill, glows } = theme.palette;
  const strokeWidth = needsReview ? 2.2 : isNice ? 1.8 : 1.5;
  const g = new Graphics({ eventMode: 'none' });

  if (needsReview) {
    drawPolygonGlow(g, frameVerts, {
      color: parseHexColor(glows.yellow.color),
      baseWidth: strokeWidth,
      glowOpacity: glows.yellow.opacity * 1.35,
    });
  } else if (statusTheme.key === 'in_progress') {
    const glowToken = isNice ? glows.violet : glows.cyan;
    drawPolygonGlow(g, frameVerts, {
      color: parseHexColor(glowToken.color),
      baseWidth: strokeWidth,
      glowOpacity: glowToken.opacity * 1.25,
    });
  }

  drawPolygonFrame(g, {
    vertices: frameVerts,
    fillColor: parseHexColor(statusTheme.fill),
    borderColor: parseHexColor(statusTheme.border),
    strokeWidth,
    dashed: statusTheme.dashed,
  });

  if (isNice) {
    g.roundRect(-PILL_W / 2 + 1.5, -PILL_H / 2 + 4, 4.5, PILL_H - 12, 1).fill({
      color: parseHexColor(pill.niceStripe),
    });
  }

  g.roundRect(contentLeft, PILL_H / 2 - 8.5, barWidth, 4, 2).fill({
    color: parseHexColor(pill.barTrack),
  });
  if (barFillWidth > 0) {
    g.roundRect(contentLeft, PILL_H / 2 - 8.5, barFillWidth, 4, 2).fill({
      color: parseHexColor(statusTheme.bar),
    });
  }

  return g;
}

export { drawSectionPillFrame };
export type { DrawSectionPillFrameOptions };
