import { CAMERA_CONFIG } from '../../config/layout-config.ts';
import type { ComputedLayoutMetrics } from '../../model/roadmap-types.ts';

import type {
  ApplyViewportResizeShiftOptions,
  CameraTransform,
  FocusBoundsTransformOptions,
  FocusTransformOptions,
  StepCameraLerpOptions,
  ViewportSize,
  ZoomAroundPointOptions,
} from './camera-types.ts';

const CAMERA_LERP_SPEED = 14;
const CAMERA_EPSILON_POS = 0.25;
const CAMERA_EPSILON_SCALE = 0.0008;
const ULTRA_MIN_SCALE = 0.04;

function calculateResetTransform(
  viewport: ViewportSize,
  metricsOrRadius: ComputedLayoutMetrics | number,
): CameraTransform {
  if (typeof metricsOrRadius === 'number') {
    return calculateLegacyRadiusReset(viewport, metricsOrRadius);
  }

  const { bounds, maxRadius } = metricsOrRadius;
  const hasValidBounds =
    bounds !== undefined &&
    Number.isFinite(bounds.width) &&
    Number.isFinite(bounds.height) &&
    bounds.width > 0 &&
    bounds.height > 0;
  if (!hasValidBounds) return calculateLegacyRadiusReset(viewport, maxRadius);

  const padding = clamp(Math.min(viewport.width, viewport.height) * 0.04, 24, 52);
  const availW = Math.max(120, viewport.width - padding * 2);
  const availH = Math.max(120, viewport.height - padding * 2);
  const fitScale = Math.min(availW / bounds.width, availH / bounds.height);
  const scale = clamp(fitScale, Math.min(CAMERA_CONFIG.resetMinScale, ULTRA_MIN_SCALE), 1.0);

  return calculateFocusTransform({
    viewport,
    worldX: (bounds.minX + bounds.maxX) / 2,
    worldY: (bounds.minY + bounds.maxY) / 2,
    scale,
  });
}

function calculateLegacyRadiusReset(viewport: ViewportSize, maxRadius: number): CameraTransform {
  const diameter = Math.max(1, maxRadius * 2);
  const fittedScale =
    (Math.min(viewport.width, viewport.height) * CAMERA_CONFIG.resetViewportFill) / diameter;
  const scale = clamp(fittedScale, CAMERA_CONFIG.resetMinScale, CAMERA_CONFIG.resetMaxScale);

  return { x: viewport.width / 2, y: viewport.height / 2, scale };
}

function calculateFocusTransform({ viewport, worldX, worldY, scale }: FocusTransformOptions): CameraTransform {
  return { scale, x: viewport.width / 2 - worldX * scale, y: viewport.height / 2 - worldY * scale };
}

function calculateFocusBoundsTransform({
  viewport,
  bounds,
  maxScale,
  padding,
}: FocusBoundsTransformOptions): CameraTransform {
  const availW = Math.max(120, viewport.width - padding * 2);
  const availH = Math.max(120, viewport.height - padding * 2);
  const fitScale = Math.min(
    availW / Math.max(1, bounds.maxX - bounds.minX),
    availH / Math.max(1, bounds.maxY - bounds.minY),
  );

  return calculateFocusTransform({
    viewport,
    worldX: (bounds.minX + bounds.maxX) / 2,
    worldY: (bounds.minY + bounds.maxY) / 2,
    scale: clamp(fitScale, ULTRA_MIN_SCALE, maxScale),
  });
}

function calculateZoomAroundPoint({ base, anchorX, anchorY, newScale }: ZoomAroundPointOptions): CameraTransform {
  const clampedScale = clamp(newScale, Math.min(CAMERA_CONFIG.minScale, ULTRA_MIN_SCALE), CAMERA_CONFIG.maxScale);
  const ratio = clampedScale / base.scale;

  return {
    scale: clampedScale,
    x: anchorX - (anchorX - base.x) * ratio,
    y: anchorY - (anchorY - base.y) * ratio,
  };
}

function stepCameraLerp({ current, target, deltaSeconds }: StepCameraLerpOptions): boolean {
  const alpha = 1 - Math.exp(-CAMERA_LERP_SPEED * Math.min(deltaSeconds, 0.08));
  current.x += (target.x - current.x) * alpha;
  current.y += (target.y - current.y) * alpha;
  current.scale += (target.scale - current.scale) * alpha;

  const isSettled =
    Math.abs(target.x - current.x) < CAMERA_EPSILON_POS &&
    Math.abs(target.y - current.y) < CAMERA_EPSILON_POS &&
    Math.abs(target.scale - current.scale) < CAMERA_EPSILON_SCALE;

  if (isSettled) Object.assign(current, target);
  return isSettled;
}

function applyViewportResizeShift({ camera, target, previous, next }: ApplyViewportResizeShiftOptions): boolean {
  if (previous.width <= 0 || previous.height <= 0) return false;
  const dx = (next.width - previous.width) / 2;
  const dy = (next.height - previous.height) / 2;
  if (dx === 0 && dy === 0) return false;

  camera.x += dx;
  camera.y += dy;
  if (target) {
    target.x += dx;
    target.y += dy;
  }
  return true;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export {
  applyViewportResizeShift,
  calculateFocusBoundsTransform,
  calculateFocusTransform,
  calculateResetTransform,
  calculateZoomAroundPoint,
  stepCameraLerp,
};
