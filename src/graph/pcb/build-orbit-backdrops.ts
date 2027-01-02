import { Container, Graphics } from 'pixi.js';

import { getOuterOrbitBackdropState } from '../../model/resolve-graph-highlight.ts';
import type { GraphHighlightMode } from '../../model/resolve-graph-highlight.ts';
import type { ComputedLayoutMetrics, LayoutQuestGuide } from '../../model/roadmap-types.ts';
import type { GraphTheme } from '../../theme/theme-types.ts';
import { createCrispText } from '../draw/create-text-elements.ts';
import { drawDashedCircle, drawDashedPolyline } from '../draw/draw-dashed-shapes.ts';
import { parseHexColor } from '../draw/parse-graph-geometry.ts';

interface CreateOuterOrbitBackdropOptions {
  layoutMetrics: ComputedLayoutMetrics;
  highlightMode: GraphHighlightMode;
  theme: GraphTheme;
}

interface DashedRingOptions {
  cx: number;
  cy: number;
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

interface GuideVisualGroup {
  normal: Graphics;
  highlight: Graphics;
  ticks?: Graphics;
  label?: Container;
}

const ORBIT_TICK_COUNT = 24;

/**
 * Builds the Outer Orbit backdrop once per scene rebuild.
 * - `questGuides === undefined` (legacy 'initial'): classic outer orbit ring + rim + ticks + label.
 * - `questGuides === []`: draws nothing (no empty orbit ring when Q = 0).
 * - Non-empty `questGuides`: draws each `'orbit'` ring or `'rail'` dashed perimeter line.
 */
function createOuterOrbitBackdrop(options: CreateOuterOrbitBackdropOptions): OuterOrbitBackdrop {
  if (options.layoutMetrics.questGuides !== undefined) {
    return createCustomQuestGuidesBackdrop({
      guides: options.layoutMetrics.questGuides,
      highlightMode: options.highlightMode,
      theme: options.theme,
    });
  }

  return createLegacyOuterOrbitBackdrop(options);
}

function createLegacyOuterOrbitBackdrop({
  layoutMetrics,
  highlightMode,
  theme,
}: CreateOuterOrbitBackdropOptions): OuterOrbitBackdrop {
  const { outerOrbitR, completedRimR } = layoutMetrics;
  const { x: cx, y: cy } = layoutMetrics.corePos ?? { x: 0, y: 0 };
  const orbitColor = parseHexColor(theme.palette.canvas.outerOrbit);
  const completedColor = parseHexColor(theme.palette.canvas.completedRim);

  const normalRing = buildDashedRing({ cx, cy, radius: outerOrbitR, color: orbitColor, width: 1.3, dash: 10, gap: 12 });
  const highlightRing = buildDashedRing({ cx, cy, radius: outerOrbitR, color: orbitColor, width: 2.2, dash: 10, gap: 12 });
  const completedRim =
    completedRimR > outerOrbitR
      ? buildDashedRing({ cx, cy, radius: completedRimR, color: completedColor, width: 1.1, dash: 2, gap: 16 })
      : null;
  const ticks = buildOrbitTicksGraphics(cx, cy, outerOrbitR, orbitColor);
  const arcLabel = createCrispText({
    text: theme.labels.outerOrbitArc,
    style: { fontFamily: theme.fonts.mono, fontSize: 15, fill: theme.palette.canvas.outerOrbitLabel, letterSpacing: 6 },
    anchorX: 0.5,
    anchorY: 1,
    x: cx,
    y: cy - outerOrbitR - 14,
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

function createCustomQuestGuidesBackdrop({
  guides,
  highlightMode,
  theme,
}: {
  guides: LayoutQuestGuide[];
  highlightMode: GraphHighlightMode;
  theme: GraphTheme;
}): OuterOrbitBackdrop {
  const container = new Container({ eventMode: 'none', interactiveChildren: false });
  if (guides.length === 0) return { container, sync: () => {} };

  const orbitColor = parseHexColor(theme.palette.canvas.outerOrbit);
  const groups: GuideVisualGroup[] = [];

  for (const guide of guides) {
    const group =
      guide.kind === 'orbit'
        ? buildOrbitGuideGroup(guide, orbitColor, theme)
        : buildRailGuideGroup(guide, orbitColor, theme);
    if (!group) continue;

    container.addChild(group.normal, group.highlight);
    if (group.ticks) container.addChild(group.ticks);
    if (group.label) container.addChild(group.label);
    groups.push(group);
  }

  function sync(nextMode: GraphHighlightMode): void {
    const { highlightOuterOrbit, isTopicFocused } = getOuterOrbitBackdropState(nextMode);
    const lineOpacity = highlightOuterOrbit ? 0.85 : isTopicFocused ? 0.16 : 0.38;
    const labelOpacity = highlightOuterOrbit ? 0.95 : isTopicFocused ? 0.2 : 0.56;

    for (const group of groups) {
      group.normal.visible = !highlightOuterOrbit;
      group.normal.alpha = lineOpacity;
      group.highlight.visible = highlightOuterOrbit;
      group.highlight.alpha = lineOpacity;
      if (group.ticks) group.ticks.alpha = lineOpacity;
      if (group.label) group.label.alpha = labelOpacity;
    }
  }

  sync(highlightMode);
  return { container, sync };
}

function buildOrbitGuideGroup(
  guide: Extract<LayoutQuestGuide, { kind: 'orbit' }>,
  orbitColor: number,
  theme: GraphTheme,
): GuideVisualGroup | null {
  if (guide.radius <= 0) return null;

  const { cx, cy, radius } = guide;
  const normal = buildDashedRing({ cx, cy, radius, color: orbitColor, width: 1.3, dash: 10, gap: 12 });
  const highlight = buildDashedRing({ cx, cy, radius, color: orbitColor, width: 2.2, dash: 10, gap: 12 });
  const ticks = buildOrbitTicksGraphics(cx, cy, radius, orbitColor);
  const label = guide.label
    ? createCrispText({
        text: guide.label,
        style: { fontFamily: theme.fonts.mono, fontSize: 13, fill: theme.palette.canvas.outerOrbitLabel, letterSpacing: 4 },
        anchorX: 0.5,
        anchorY: 1,
        x: cx,
        y: cy - radius - 12,
      })
    : undefined;

  return { normal, highlight, ticks, label };
}

function buildRailGuideGroup(
  guide: Extract<LayoutQuestGuide, { kind: 'rail' }>,
  orbitColor: number,
  theme: GraphTheme,
): GuideVisualGroup | null {
  if (Math.abs(guide.x2 - guide.x1) < 4) return null;

  const left = Math.min(guide.x1, guide.x2);
  const right = Math.max(guide.x1, guide.x2);
  const pts = [{ x: left, y: guide.y }, { x: right, y: guide.y }];

  const normal = new Graphics({ eventMode: 'none' });
  drawDashedPolyline(normal, pts, { color: orbitColor, width: 1.4, alpha: 1, dash: 10, gap: 8 });
  drawRailEndCaps(normal, left, right, guide.y, orbitColor, 1.4);

  const highlight = new Graphics({ eventMode: 'none' });
  drawDashedPolyline(highlight, pts, { color: orbitColor, width: 2.3, alpha: 1, dash: 10, gap: 8 });
  drawRailEndCaps(highlight, left, right, guide.y, orbitColor, 2.2);

  const label = guide.label
    ? createCrispText({
        text: guide.label,
        style: { fontFamily: theme.fonts.mono, fontSize: 11, fontWeight: '700', fill: theme.palette.canvas.outerOrbitLabel, letterSpacing: 2.8 },
        anchorX: 0,
        anchorY: 1,
        x: left + 10,
        y: guide.y - 8,
      })
    : undefined;

  return { normal, highlight, label };
}

function drawRailEndCaps(
  g: Graphics,
  left: number,
  right: number,
  y: number,
  color: number,
  width: number,
): void {
  const capH = 7;
  g.moveTo(left, y - capH)
    .lineTo(left, y + capH)
    .moveTo(right, y - capH)
    .lineTo(right, y + capH)
    .stroke({ color, width, alpha: 0.9 });
}

function buildDashedRing({ cx, cy, radius, color, width, dash, gap }: DashedRingOptions): Graphics {
  const g = new Graphics({ eventMode: 'none' });
  drawDashedCircle(g, { cx, cy, radius }, { color, width, alpha: 1, dash, gap });
  return g;
}

function buildOrbitTicksGraphics(cx: number, cy: number, radius: number, color: number): Graphics {
  const g = new Graphics({ eventMode: 'none' });
  for (let i = 0; i < ORBIT_TICK_COUNT; i++) {
    const angle = (i / ORBIT_TICK_COUNT) * Math.PI * 2;
    const isMajor = i % 6 === 0;
    const inner = radius - (isMajor ? 10 : 5);
    const outer = radius + (isMajor ? 10 : 5);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    g.moveTo(cx + cos * inner, cy + sin * inner)
      .lineTo(cx + cos * outer, cy + sin * outer)
      .stroke({ color, width: isMajor ? 1.4 : 0.9, alpha: isMajor ? 0.9 : 0.55 });
  }
  return g;
}

export { createOuterOrbitBackdrop };
export type { CreateOuterOrbitBackdropOptions, OuterOrbitBackdrop };
