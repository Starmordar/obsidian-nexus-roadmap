import type { SceneVisualIndex } from './sync-scene-visual-state.ts';

const LOD_SCALE_EPSILON = 0.004;

/**
 * 3-tier semantic LOD: smoothly fades tiny unreadable pill micro-text and
 * switches to clean color-coded status blocks + crisper silkscreen zones when
 * zoomed far out (e.g. < 0.25x on 500–1,000 node boards).
 */
function syncSceneZoomLod(
  scene: SceneVisualIndex,
  zoomScale: number,
  onZoneBoostChange: () => void,
): void {
  if (Math.abs(zoomScale - scene.lastLodScale) < LOD_SCALE_EPSILON) return;
  scene.lastLodScale = zoomScale;

  const isDense = scene.pillLodRefs.length >= 120;
  const detailStart = isDense ? 0.26 : 0.22;
  const macroEnd = isDense ? 0.17 : 0.14;

  let detailAlpha = 1;
  let macroAlpha = 0;
  let nextZoneBoost = 1;

  if (zoomScale <= macroEnd) {
    detailAlpha = 0;
    macroAlpha = 0.92;
    nextZoneBoost = 1.38;
  } else if (zoomScale < detailStart) {
    const t = (zoomScale - macroEnd) / (detailStart - macroEnd);
    detailAlpha = t;
    macroAlpha = (1 - t) * 0.92;
    nextZoneBoost = 1 + (1 - t) * 0.38;
  }

  for (const pill of scene.pillLodRefs) {
    if (pill.detail.destroyed) continue;
    pill.detail.visible = detailAlpha > 0.04;
    pill.detail.alpha = detailAlpha;
    pill.macroBlock.visible = macroAlpha > 0.04;
    pill.macroBlock.alpha = macroAlpha;
  }

  if (Math.abs(nextZoneBoost - scene.lodZoneBoost) > 0.02) {
    scene.lodZoneBoost = nextZoneBoost;
    onZoneBoostChange();
  }
}

export { syncSceneZoomLod };
