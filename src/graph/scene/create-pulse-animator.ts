import { Container, Graphics } from 'pixi.js';

import { samplePointAlongPolyline } from '../draw/parse-graph-geometry.ts';

import type { OrbitingDotRef, PulseTrack } from './scene-types.ts';

interface PulsePacketVisual {
  track: PulseTrack;
  container: Container;
  trail: Graphics;
  head: Graphics;
}

interface PulseAnimator {
  layer: Container;
  tick: (elapsedSeconds: number) => void;
}

interface CreatePulseAnimatorOptions {
  pulseTracks: PulseTrack[];
  trunkContainersByTopic: Map<string, Container>;
  pulsingTargets: Container[];
  orbitingDots: OrbitingDotRef[];
}

const TRAIL_PROGRESS_DELTA = 0.045;

/**
 * Animates pulsing badges, orbiting completed-quest dots, and traveling PCB
 * trunk energy packets using pre-tessellated stable Graphics (zero per-frame
 * `clear()` or GPU geometry rebuilds).
 */
function createPulseAnimator({
  pulseTracks,
  trunkContainersByTopic,
  pulsingTargets,
  orbitingDots,
}: CreatePulseAnimatorOptions): PulseAnimator {
  const layer = new Container({ eventMode: 'none', interactiveChildren: false });
  const packets: PulsePacketVisual[] = pulseTracks.map(track => {
    const packet = buildPulsePacketVisual(track);
    layer.addChild(packet.container);
    return packet;
  });

  function tick(elapsedSeconds: number): void {
    const pulseAlpha = 0.72 + 0.28 * Math.sin(elapsedSeconds * 3.1);
    for (const target of pulsingTargets) {
      if (!target.destroyed) target.alpha = pulseAlpha;
    }

    for (const dot of orbitingDots) {
      if (dot.graphics.destroyed) continue;
      const theta = dot.baseAngle + elapsedSeconds * dot.speed;
      const lx = Math.cos(theta) * dot.rx;
      const ly = Math.sin(theta) * dot.ry;
      dot.graphics.position.set(lx * dot.cosR - ly * dot.sinR, lx * dot.sinR + ly * dot.cosR);
    }

    for (const packet of packets) {
      if (packet.container.destroyed) continue;
      const trunkAlpha = trunkContainersByTopic.get(packet.track.topicId)?.alpha ?? 0.5;
      if (trunkAlpha < 0.25) {
        packet.container.visible = false;
        continue;
      }

      const progress = (packet.track.phase + elapsedSeconds * packet.track.speed) % 1;
      const head = samplePointAlongPolyline(packet.track.polyline, progress);
      const trail = samplePointAlongPolyline(
        packet.track.polyline,
        Math.max(0, progress - TRAIL_PROGRESS_DELTA),
      );
      const dx = head.x - trail.x;
      const dy = head.y - trail.y;
      const length = Math.hypot(dx, dy);

      packet.container.visible = true;
      packet.container.alpha = Math.min(1, trunkAlpha * 0.95);
      packet.head.position.set(head.x, head.y);

      if (length > 0.1) {
        packet.trail.visible = true;
        packet.trail.position.set(trail.x, trail.y);
        packet.trail.rotation = Math.atan2(dy, dx);
        packet.trail.scale.set(length, 1);
      } else {
        packet.trail.visible = false;
      }
    }
  }

  return { layer, tick };
}

function buildPulsePacketVisual(track: PulseTrack): PulsePacketVisual {
  const trail = new Graphics({ eventMode: 'none' })
    .rect(0, -1.7, 1, 3.4)
    .fill({ color: track.color, alpha: 0.55 });

  const head = new Graphics({ eventMode: 'none' })
    .circle(0, 0, 4.8)
    .fill({ color: track.color, alpha: 0.28 })
    .circle(0, 0, 2.3)
    .fill({ color: 0xffffff, alpha: 0.9 });

  const container = new Container({
    visible: false,
    eventMode: 'none',
    interactiveChildren: false,
    children: [trail, head],
  });

  return { track, container, trail, head };
}

export { createPulseAnimator };
export type { CreatePulseAnimatorOptions, PulseAnimator };
