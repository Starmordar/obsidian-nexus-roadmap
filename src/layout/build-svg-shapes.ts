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
  // Leaves generous top-right notch room for two-digit progress counters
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

/**
 * Asymmetric Cyberpunk 2077 notched octagon/diamond for the central core frame.
 */
function buildCyberCoreFramePath(radius: number): string {
  const scale = (ratio: number) => (ratio * radius).toFixed(1);

  return [
    `M ${scale(-0.18)},${scale(-1)}`,
    `L ${scale(0.18)},${scale(-1)}`,
    `L ${scale(0.92)},${scale(-0.26)}`,
    `L ${scale(0.92)},${scale(0.18)}`,
    `L ${scale(0.82)},${scale(0.28)}`,
    `L ${scale(0.82)},${scale(0.41)}`,
    `L ${scale(0.32)},${scale(0.91)}`,
    `L ${scale(0.24)},${scale(0.91)}`,
    `L ${scale(0.16)},${scale(1)}`,
    `L ${scale(-0.18)},${scale(1)}`,
    `L ${scale(-0.92)},${scale(0.26)}`,
    `L ${scale(-0.92)},${scale(-0.18)}`,
    `L ${scale(-0.82)},${scale(-0.28)}`,
    `L ${scale(-0.82)},${scale(-0.41)}`,
    `L ${scale(-0.32)},${scale(-0.91)}`,
    `L ${scale(-0.24)},${scale(-0.91)}`,
    'Z',
  ].join(' ');
}

/**
 * Stepped armored outer socket housing that wraps the central core and docks PCB buses.
 */
function buildCyberCoreHousingPath(radius: number): string {
  const scale = (ratio: number) => (ratio * radius).toFixed(1);

  return [
    `M ${scale(-0.24)},${scale(-1)}`,
    `L ${scale(0.24)},${scale(-1)}`,
    `L ${scale(0.34)},${scale(-0.9)}`,
    `L ${scale(0.44)},${scale(-0.9)}`,
    `L ${scale(0.9)},${scale(-0.44)}`,
    `L ${scale(0.9)},${scale(-0.34)}`,
    `L ${scale(1)},${scale(-0.24)}`,
    `L ${scale(1)},${scale(0.24)}`,
    `L ${scale(0.9)},${scale(0.34)}`,
    `L ${scale(0.9)},${scale(0.44)}`,
    `L ${scale(0.44)},${scale(0.9)}`,
    `L ${scale(0.34)},${scale(0.9)}`,
    `L ${scale(0.24)},${scale(1)}`,
    `L ${scale(-0.24)},${scale(1)}`,
    `L ${scale(-0.34)},${scale(0.9)}`,
    `L ${scale(-0.44)},${scale(0.9)}`,
    `L ${scale(-0.9)},${scale(0.44)}`,
    `L ${scale(-0.9)},${scale(0.34)}`,
    `L ${scale(-1)},${scale(0.24)}`,
    `L ${scale(-1)},${scale(-0.24)}`,
    `L ${scale(-0.9)},${scale(-0.34)}`,
    `L ${scale(-0.9)},${scale(-0.44)}`,
    `L ${scale(-0.44)},${scale(-0.9)}`,
    `L ${scale(-0.34)},${scale(-0.9)}`,
    'Z',
  ].join(' ');
}

/**
 * Chamfered Cyberpunk rhombus with flat-cut tips for quest nodes and accents.
 */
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

/**
 * Recessed inner bezel matching the stepped Cyberpunk perk frame.
 */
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

/**
 * Pointy-top regular hexagon centered at (0, 0) for completed outer-orbit relic crests.
 */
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
export type {
  ChamferRectOptions,
  CyberPerkInnerOptions,
  CyberPerkTabOptions,
};
