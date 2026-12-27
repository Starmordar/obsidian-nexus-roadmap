import { Container, Graphics, Text } from 'pixi.js';
import type { TextStyleOptions } from 'pixi.js';

import { parseHexColor } from './parse-graph-geometry.ts';

interface CrispTextOptions {
  text: string;
  style: TextStyleOptions;
  anchorX?: number;
  anchorY?: number;
  x?: number;
  y?: number;
  resolution?: number;
}

interface BadgeChipOptions {
  x: number;
  y: number;
  width: number;
  height: number;
  bg: string;
  stroke: string;
  strokeAlpha?: number;
  textColor: string;
  label: string;
  fontFamily: string;
  fontSize: number;
}

const DEFAULT_TEXT_RESOLUTION = 3;
const FONT_PRELOAD_TIMEOUT_MS = 800;

function createCrispText({
  text,
  style,
  anchorX = 0,
  anchorY = 0,
  x = 0,
  y = 0,
  resolution = DEFAULT_TEXT_RESOLUTION,
}: CrispTextOptions): Text {
  return new Text({
    text,
    style,
    anchor: { x: anchorX, y: anchorY },
    x,
    y,
    resolution,
    eventMode: 'none',
  });
}

function buildBadgeChip({
  x,
  y,
  width,
  height,
  bg,
  stroke,
  strokeAlpha = 1,
  textColor,
  label,
  fontFamily,
  fontSize,
}: BadgeChipOptions): Container {
  const bgGraphics = new Graphics({ eventMode: 'none' })
    .roundRect(-width / 2, -height / 2, width, height, 2)
    .fill({ color: parseHexColor(bg) })
    .stroke({ color: parseHexColor(stroke), width: 1.1, alpha: strokeAlpha });

  const labelText = createCrispText({
    text: label,
    style: { fontFamily, fontSize, fontWeight: '700', fill: textColor },
    anchorX: 0.5,
    anchorY: 0.5,
  });

  return new Container({
    x,
    y,
    eventMode: 'none',
    interactiveChildren: false,
    children: [bgGraphics, labelText],
  });
}

async function preloadGraphFonts(doc: Document): Promise<void> {
  const fontSet = doc.fonts;
  if (!fontSet) return;

  const loadTasks = Promise.allSettled([
    fontSet.load('700 12px "Nexus Chakra Petch"'),
    fontSet.load('600 12px "Nexus Inter"'),
    fontSet.load('700 12px "Nexus JetBrains Mono"'),
    fontSet.ready,
  ]);
  const timeout = new Promise<void>(resolve => {
    (doc.defaultView ?? window).setTimeout(resolve, FONT_PRELOAD_TIMEOUT_MS);
  });

  await Promise.race([loadTasks, timeout]);
}

export { buildBadgeChip, createCrispText, preloadGraphFonts };
export type { BadgeChipOptions, CrispTextOptions };
