import { buildCyberCoreFramePath, buildCyberCoreHousingPath } from './build-core-shapes.ts';

interface ChamferRectOptions {
  width: number;
  height: number;
  cut?: number;
}

interface CyberPerkTabOptions {
  width: number;
  height: number;
  tabHeight?: number;
  cornerCut?: number;
  topLeftCut?: number;
  topRightCut?: number;
}

interface CyberPerkInnerOptions {
  width: number;
  height: number;
  inset?: number;
  cut?: number;
}

function buildChamferRectPath({ width, height, cut = 10 }: ChamferRectOptions): string {
  const hw = width / 2;
  const hh = height / 2;

  return `M ${-hw},${-hh} L ${hw - cut},${-hh} L ${hw},${-hh + cut} L ${hw},${hh} L ${-hw + cut},${hh} L ${-hw},${hh - cut} Z`;
}

/**
 * Cyberpunk 2077 stepped-tab perk node outline with a raised top-left tab
 * for serial text, a 45-degree step down to the recessed top-right counter
 * shoulder, and chamfered outer corners.
 */
function buildCyberPerkTabPath({
  width,
  height,
  tabHeight = 17,
  cornerCut = 11,
  topLeftCut = 5,
  topRightCut = 6,
}: CyberPerkTabOptions): string {
  const hw = width / 2;
  const hh = height / 2;
  const tabTop = -hh - tabHeight;
  const tabEndX = -10;
  const dropEndX = tabEndX + tabHeight;

  return [
    `M ${-hw + topLeftCut},${tabTop}`,
    `L ${tabEndX},${tabTop}`,
    `L ${dropEndX},${-hh}`,
    `L ${hw - topRightCut},${-hh}`,
    `L ${hw},${-hh + topRightCut}`,
    `L ${hw},${hh - cornerCut}`,
    `L ${hw - cornerCut},${hh}`,
    `L ${-hw + cornerCut},${hh}`,
    `L ${-hw},${hh - cornerCut}`,
    `L ${-hw},${tabTop + topLeftCut}`,
    'Z',
  ].join(' ');
}

function buildCyberRhombusPath(radius: number, tipCut = 14): string {
  const c = tipCut;

  return [
    `M ${-c},${-(radius - c)}`,
    `L ${c},${-(radius - c)}`,
    `L ${radius - c},${-c}`,
    `L ${radius - c},${c}`,
    `L ${c},${radius - c}`,
    `L ${-c},${radius - c}`,
    `L ${-(radius - c)},${c}`,
    `L ${-(radius - c)},${-c}`,
    'Z',
  ].join(' ');
}

function buildCyberPerkInnerPath({
  width,
  height,
  inset = 7,
  cut = 7,
}: CyberPerkInnerOptions): string {
  const hw = width / 2 - inset;
  const hh = height / 2 - inset;

  return [
    `M ${-hw + cut},${-hh}`,
    `L ${hw - cut},${-hh}`,
    `L ${hw},${-hh + cut}`,
    `L ${hw},${hh - cut}`,
    `L ${hw - cut},${hh}`,
    `L ${-hw + cut},${hh}`,
    `L ${-hw},${hh - cut}`,
    `L ${-hw},${-hh + cut}`,
    'Z',
  ].join(' ');
}

function buildCyberHexPath(radius: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 3;
    const x = (Math.cos(angle) * radius).toFixed(1);
    const y = (Math.sin(angle) * radius).toFixed(1);
    pts.push(`${i === 0 ? 'M' : 'L'} ${x},${y}`);
  }

  return `${pts.join(' ')} Z`;
}

export {
  buildChamferRectPath,
  buildCyberCoreFramePath,
  buildCyberCoreHousingPath,
  buildCyberHexPath,
  buildCyberPerkInnerPath,
  buildCyberPerkTabPath,
  buildCyberRhombusPath,
};
export type { ChamferRectOptions, CyberPerkInnerOptions, CyberPerkTabOptions };
