import { Container, Graphics } from 'pixi.js';

import { getOuterOrbitBackdropState } from '../../model/resolve-graph-highlight.ts';
import type { GraphHighlightMode } from '../../model/resolve-graph-highlight.ts';
import type { ComputedLayoutMetrics } from '../../model/roadmap-types.ts';
import type { GraphTheme } from '../../theme/theme-types.ts';
import { createCrispText } from '../draw/create-text-elements.ts';
import { drawDashedCircle } from '../draw/draw-dashed-shapes.ts';
import { parseHexColor } from '../draw/parse-graph-geometry.ts';

interface CreateOuterOrbitBackdropOptions {
  layoutMetrics: ComputedLayoutMetrics;
  highlightMode: GraphHighlightMode;
  theme: GraphTheme;
}

interface DashedRingOptions {
  radius: number;
  color: number;
  width: number;
  dash: number;
  gap: number;
}

interface OuterOrbitBackdrop {
  container: Container;
  sync: (highlightMode: GraphHighlightMode) => void;
}

const ORBIT_TICK_COUNT = 24;

/**
 * Builds the Outer Orbit ring, completed rim, ticks, and arc label once per scene
 * rebuild so highlight changes only toggle visibility/alpha with zero re-tessellation.
 */
function createOuterOrbitBackdrop({
  layoutMetrics,
  highlightMode,
  theme,
}: CreateOuterOrbitBackdropOptions): OuterOrbitBackdrop {
  const { outerOrbitR, completedRimR } = layoutMetrics;
  const orbitColor = parseHexColor(theme.palette.canvas.outerOrbit);
  const completedColor = parseHexColor(theme.palette.canvas.completedRim);

  const normalRing = buildDashedRing({
    radius: outerOrbitR,
    color: orbitColor,
    width: 1.3,
    dash: 10,
    gap: 12,
  });
  const highlightRing = buildDashedRing({
    radius: outerOrbitR,
    color: orbitColor,
    width: 2.2,
    dash: 10,
    gap: 12,
  });
  const completedRim =
    completedRimR > outerOrbitR
      ? buildDashedRing({
          radius: completedRimR,
          color: completedColor,
          width: 1.1,
          dash: 2,
          gap: 16,
        })
      : null;
  const ticks = buildOrbitTicksGraphics(outerOrbitR, orbitColor);
  const arcLabel = createCrispText({
    text: theme.labels.outerOrbitArc,
    style: {
      fontFamily: theme.fonts.mono,
      fontSize: 15,
      fill: theme.palette.canvas.outerOrbitLabel,
      letterSpacing: 6,
    },
    anchorX: 0.5,
    anchorY: 1,
    y: -outerOrbitR - 14,
  });

  const children = completedRim
    ? [normalRing, highlightRing, completedRim, ticks, arcLabel]
    : [normalRing, highlightRing, ticks, arcLabel];
  const container = new Container({ eventMode: 'none', interactiveChildren: false, children });

  function sync(nextMode: GraphHighlightMode): void {
    const { highlightOuterOrbit, isTopicFocused } = getOuterOrbitBackdropState(nextMode);
    const ringOpacity = highlightOuterOrbit ? 0.85 : isTopicFocused ? 0.16 : 0.36;
    const rimOpacity = highlightOuterOrbit ? 0.55 : isTopicFocused ? 0.1 : 0.24;
    const labelOpacity = highlightOuterOrbit ? 0.95 : isTopicFocused ? 0.2 : 0.52;

    normalRing.visible = !highlightOuterOrbit;
    normalRing.alpha = ringOpacity;
    highlightRing.visible = highlightOuterOrbit;
    highlightRing.alpha = ringOpacity;
    if (completedRim) completedRim.alpha = rimOpacity;
    ticks.alpha = ringOpacity;
    arcLabel.alpha = labelOpacity;
  }

  sync(highlightMode);
  return { container, sync };
}

function buildDashedRing({ radius, color, width, dash, gap }: DashedRingOptions): Graphics {
  const g = new Graphics({ eventMode: 'none' });
  drawDashedCircle(g, { cx: 0, cy: 0, radius }, { color, width, alpha: 1, dash, gap });
  return g;
}

function buildOrbitTicksGraphics(radius: number, color: number): Graphics {
  const g = new Graphics({ eventMode: 'none' });
  for (let i = 0; i < ORBIT_TICK_COUNT; i++) {
    const angle = (i / ORBIT_TICK_COUNT) * Math.PI * 2;
    const isMajor = i % 6 === 0;
    const inner = radius - (isMajor ? 10 : 5);
    const outer = radius + (isMajor ? 10 : 5);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    g.moveTo(cos * inner, sin * inner)
      .lineTo(cos * outer, sin * outer)
      .stroke({ color, width: isMajor ? 1.4 : 0.9, alpha: isMajor ? 0.9 : 0.55 });
  }
  return g;
}

export { createOuterOrbitBackdrop };
export type { CreateOuterOrbitBackdropOptions, OuterOrbitBackdrop };
