import { Container, Graphics } from 'pixi.js';

import type { GraphHighlightMode } from '../../model/resolve-graph-highlight.ts';
import type { LayoutSilkscreenZone } from '../../model/roadmap-types.ts';
import type { GraphTheme } from '../../theme/theme-types.ts';
import { createCrispText } from '../draw/create-text-elements.ts';
import { drawDashedPolygon } from '../draw/draw-dashed-shapes.ts';
import { parseHexColor } from '../draw/parse-graph-geometry.ts';
import type { SilkscreenZoneVisual } from '../scene/scene-types.ts';

interface BuildSilkscreenZonesOptions {
  zones?: LayoutSilkscreenZone[];
  highlightMode: GraphHighlightMode;
  reviewTopicIds: ReadonlySet<string>;
  theme: GraphTheme;
}

interface ResolveSilkscreenOpacityOptions {
  zone: LayoutSilkscreenZone;
  baseAlpha: number;
  mode: GraphHighlightMode;
  reviewTopicIds: ReadonlySet<string>;
  hoveredTopicId: string | null;
  lodBoost?: number;
}

const DEFAULT_ZONE_ALPHA = 0.56;
const DASHED_ZONE_ALPHA = 0.5;

function buildSilkscreenZonesLayer({
  zones,
  highlightMode,
  reviewTopicIds,
  theme,
}: BuildSilkscreenZonesOptions): { container: Container; visuals: SilkscreenZoneVisual[] } {
  const container = new Container({ eventMode: 'none', interactiveChildren: false });
  const visuals: SilkscreenZoneVisual[] = [];
  if (!zones || zones.length === 0) return { container, visuals };

  for (const zone of zones) {
    if (zone.width <= 0 || zone.height <= 0) continue;

    const baseAlpha = zone.dashed ? DASHED_ZONE_ALPHA : DEFAULT_ZONE_ALPHA;
    const zoneContainer = buildZoneVisual(zone, theme);
    zoneContainer.alpha = resolveSilkscreenZoneOpacity({
      zone,
      baseAlpha,
      mode: highlightMode,
      reviewTopicIds,
      hoveredTopicId: null,
    });

    container.addChild(zoneContainer);
    visuals.push({ container: zoneContainer, zone, baseAlpha });
  }

  return { container, visuals };
}

function buildZoneVisual(zone: LayoutSilkscreenZone, theme: GraphTheme): Container {
  const { x, y, width, height, dashed, label } = zone;
  const color = parseHexColor(zone.color);
  const g = new Graphics({ eventMode: 'none' });

  // Subtle translucent PCB substrate tint inside the silkscreen boundary.
  g.rect(x, y, width, height).fill({ color, alpha: dashed ? 0.025 : 0.04 });

  if (dashed) {
    drawDashedPolygon(
      g,
      [x, y, x + width, y, x + width, y + height, x, y + height],
      { color, width: 1.25, alpha: 0.72, dash: 8, gap: 6 },
    );
  } else {
    g.rect(x, y, width, height).stroke({ color, width: 1, alpha: 0.18 });
    drawCornerBrackets(g, x, y, width, height, color);
  }

  const children: Container[] = [g];
  if (label.trim().length > 0) {
    const labelText = createCrispText({
      text: label,
      style: {
        fontFamily: theme.fonts.mono,
        fontSize: 10,
        fontWeight: '700',
        fill: zone.color,
        letterSpacing: 1.4,
      },
      anchorX: 0,
      anchorY: 0,
      x: x + 10,
      y: y + 6,
    });
    labelText.alpha = 0.88;
    children.push(labelText);
  }

  return new Container({ eventMode: 'none', interactiveChildren: false, children });
}

function drawCornerBrackets(
  g: Graphics,
  x: number,
  y: number,
  width: number,
  height: number,
  color: number,
): void {
  const leg = Math.min(22, Math.max(10, Math.min(width, height) * 0.14));
  const right = x + width;
  const bottom = y + height;

  // Top-left
  g.moveTo(x, y + leg).lineTo(x, y).lineTo(x + leg, y);
  // Top-right
  g.moveTo(right - leg, y).lineTo(right, y).lineTo(right, y + leg);
  // Bottom-right
  g.moveTo(right, bottom - leg).lineTo(right, bottom).lineTo(right - leg, bottom);
  // Bottom-left
  g.moveTo(x + leg, bottom).lineTo(x, bottom).lineTo(x, bottom - leg);

  g.stroke({ color, width: 2, alpha: 0.92, join: 'miter', cap: 'square' });
}

function resolveSilkscreenZoneOpacity({
  zone,
  baseAlpha,
  mode,
  reviewTopicIds,
  hoveredTopicId,
  lodBoost = 1,
}: ResolveSilkscreenOpacityOptions): number {
  const boosted = Math.min(0.92, baseAlpha * lodBoost);

  if (mode.kind === 'topic') {
    if (!zone.topicId) return 0.18;
    return zone.topicId === mode.topicId ? Math.min(1, boosted + 0.32) : 0.14;
  }

  if (mode.kind === 'review') {
    if (!zone.topicId) return 0.18;
    return reviewTopicIds.has(zone.topicId) ? Math.min(1, boosted + 0.3) : 0.14;
  }

  if (mode.kind === 'outer-orbit') {
    return 0.2;
  }

  if (mode.kind === 'quest') {
    if (!zone.topicId || !mode.relatedTopicId) return 0.16;
    return zone.topicId === mode.relatedTopicId ? Math.min(1, boosted + 0.25) : 0.14;
  }

  if (hoveredTopicId && zone.topicId) {
    return zone.topicId === hoveredTopicId ? Math.min(1, boosted + 0.32) : boosted * 0.72;
  }

  return boosted;
}

export { buildSilkscreenZonesLayer, resolveSilkscreenZoneOpacity };
export type { BuildSilkscreenZonesOptions, ResolveSilkscreenOpacityOptions };
