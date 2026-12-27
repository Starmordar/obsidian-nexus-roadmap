import { Graphics } from 'pixi.js';

import { drawDashedEllipse, drawRotatedEllipse } from '../../draw/draw-dashed-shapes.ts';
import { drawStarSparkle } from '../../draw/draw-node-primitives.ts';
import type { OrbitingDotRef } from '../../scene/scene-types.ts';

interface BuildCompletedQuestOrbitOptions {
  accentColor: number;
  secondaryColor: number;
  orbitingDots: OrbitingDotRef[];
}

interface OrbitingDotOptions {
  radius: number;
  color: number;
  rotationRad: number;
  baseAngle: number;
  speed: number;
}

const ACTIVE_HALO_STARS: Array<[number, number, number, number]> = [
  [-64, 18, 1.2, 0.48],
  [66, -26, 1.2, 0.48],
  [52, 24, 1.2, 0.52],
  [-42, -34, 1.1, 0.45],
];

const COMPLETED_ORBIT_RX = 50;
const COMPLETED_ORBIT_RY = 17;
const COMPLETED_ORBIT_TILT_RAD = Math.PI / 6;

function drawActiveQuestHalo(accentColor: number, isNew: boolean): Graphics {
  const halo = new Graphics({ eventMode: 'none', alpha: isNew ? 0.36 : 0.74 });
  drawDashedEllipse(
    halo,
    { cx: 0, cy: 0, rx: 54, ry: 30, rotationRad: (-22 * Math.PI) / 180 },
    { color: accentColor, width: 1, alpha: 0.55, dash: 2, gap: 5.5 },
  );
  drawStarSparkle(halo, { cx: -56, cy: -24, radius: 5 }, { color: accentColor, alpha: 0.78 });
  drawStarSparkle(halo, { cx: 59, cy: -8, radius: 3.5 }, { color: accentColor, alpha: 0.68 });

  for (const [dx, dy, r, alpha] of ACTIVE_HALO_STARS) {
    halo.circle(dx, dy, r).fill({ color: accentColor, alpha });
  }

  return halo;
}

function buildCompletedQuestOrbit({
  accentColor,
  secondaryColor,
  orbitingDots,
}: BuildCompletedQuestOrbitOptions): { halo: Graphics; dotA: Graphics; dotB: Graphics } {
  const halo = new Graphics({ eventMode: 'none' });
  drawRotatedEllipse(
    halo,
    {
      cx: 0,
      cy: 0,
      rx: COMPLETED_ORBIT_RX,
      ry: COMPLETED_ORBIT_RY,
      rotationRad: -COMPLETED_ORBIT_TILT_RAD,
    },
    { color: accentColor, width: 1.15, alpha: 0.5 },
  );
  drawDashedEllipse(
    halo,
    {
      cx: 0,
      cy: 0,
      rx: COMPLETED_ORBIT_RX,
      ry: COMPLETED_ORBIT_RY,
      rotationRad: COMPLETED_ORBIT_TILT_RAD,
    },
    { color: secondaryColor, width: 1.05, alpha: 0.44, dash: 5, gap: 5 },
  );

  const dotA = createOrbitingDot(orbitingDots, {
    radius: 2.8,
    color: accentColor,
    rotationRad: -COMPLETED_ORBIT_TILT_RAD,
    baseAngle: 0,
    speed: 0.55,
  });
  const dotB = createOrbitingDot(orbitingDots, {
    radius: 2.4,
    color: secondaryColor,
    rotationRad: COMPLETED_ORBIT_TILT_RAD,
    baseAngle: Math.PI,
    speed: -0.45,
  });

  return { halo, dotA, dotB };
}

function createOrbitingDot(
  orbitingDots: OrbitingDotRef[],
  { radius, color, rotationRad, baseAngle, speed }: OrbitingDotOptions,
): Graphics {
  const graphics = new Graphics({ eventMode: 'none' }).circle(0, 0, radius).fill({ color });
  orbitingDots.push({
    graphics,
    rx: COMPLETED_ORBIT_RX,
    ry: COMPLETED_ORBIT_RY,
    cosR: Math.cos(rotationRad),
    sinR: Math.sin(rotationRad),
    baseAngle,
    speed,
  });
  return graphics;
}

export { buildCompletedQuestOrbit, drawActiveQuestHalo };
export type { BuildCompletedQuestOrbitOptions };
