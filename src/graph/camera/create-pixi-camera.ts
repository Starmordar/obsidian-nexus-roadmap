import { CAMERA_CONFIG } from '../../config/layout-config.ts';

import {
  applyViewportResizeShift,
  calculateFocusBoundsTransform,
  calculateFocusTransform,
  calculateResetTransform,
  calculateZoomAroundPoint,
  stepCameraLerp,
} from './calculate-camera-transform.ts';
import type {
  CameraTransform,
  FocusBoundsOptions,
  PixiCameraController,
  PixiCameraOptions,
  ViewportSize,
} from './camera-types.ts';
import { registerCameraInput } from './register-camera-input.ts';

function createPixiCamera(options: PixiCameraOptions): PixiCameraController {
  const { canvas, canvasWrapper, worldContainer, getLayoutMetrics } = options;
  const hostWin = canvasWrapper.ownerDocument.defaultView ?? window;
  const camera: CameraTransform = { x: 0, y: 0, scale: CAMERA_CONFIG.initialScale };
  let animationTarget: CameraTransform | null = null;
  let hasUserAdjusted = false;
  let lastSize: ViewportSize = {
    width: canvasWrapper.clientWidth,
    height: canvasWrapper.clientHeight,
  };

  const dispose = registerCameraInput({
    canvas,
    hostWin,
    getScrollZoomStep: options.getScrollZoomStep,
    isPointerOverInteractiveNode: options.isPointerOverInteractiveNode,
    onCanvasClick: options.onCanvasClick,
    getTransform: () => camera,
    onCancelAnimation: () => {
      animationTarget = null;
    },
    onPanTo: (x, y, hasDragged) => {
      if (hasDragged) hasUserAdjusted = true;
      camera.x = x;
      camera.y = y;
      apply();
    },
    onZoomAtPoint: (anchorX, anchorY, newScale) => {
      Object.assign(camera, calculateZoomAroundPoint({ base: camera, anchorX, anchorY, newScale }));
      hasUserAdjusted = true;
      apply();
    },
  });

  function readViewport(): ViewportSize {
    const width = canvasWrapper.clientWidth;
    const height = canvasWrapper.clientHeight;
    if (width > 0 && height > 0) lastSize = { width, height };
    return {
      width: width || CAMERA_CONFIG.fallbackWidth,
      height: height || CAMERA_CONFIG.fallbackHeight,
    };
  }

  function apply(): void {
    worldContainer.position.set(camera.x, camera.y);
    worldContainer.scale.set(camera.scale);
  }

  function reset({ animate = false }: { animate?: boolean } = {}): void {
    const target = calculateResetTransform(readViewport(), getLayoutMetrics().maxRadius);
    hasUserAdjusted = false;
    if (animate) {
      animationTarget = target;
      return;
    }
    animationTarget = null;
    Object.assign(camera, target);
    apply();
  }

  function handleResize(): void {
    const next = { width: canvasWrapper.clientWidth, height: canvasWrapper.clientHeight };
    if (next.width <= 0 || next.height <= 0) return;
    if (!hasUserAdjusted) return reset({ animate: false });
    const didShift = applyViewportResizeShift({
      camera,
      target: animationTarget,
      previous: lastSize,
      next,
    });
    if (didShift) apply();
    lastSize = next;
  }

  function zoomAroundCenter(factor: number): void {
    const { width, height } = readViewport();
    const base = animationTarget ?? camera;
    hasUserAdjusted = true;
    animationTarget = calculateZoomAroundPoint({
      base,
      anchorX: width / 2,
      anchorY: height / 2,
      newScale: base.scale * factor,
    });
  }

  return {
    getState: () => ({ ...camera }),
    apply,
    tick: deltaSeconds => {
      if (!animationTarget) return;
      if (stepCameraLerp({ current: camera, target: animationTarget, deltaSeconds })) {
        animationTarget = null;
      }
      apply();
    },
    reset,
    handleResize,
    focusOn: (worldX, worldY, scale = CAMERA_CONFIG.defaultFocusScale) => {
      hasUserAdjusted = true;
      animationTarget = calculateFocusTransform({
        viewport: readViewport(),
        worldX,
        worldY,
        scale,
      });
    },
    focusBounds: (bounds, opts = {}) => {
      hasUserAdjusted = true;
      animationTarget = calculateFocusBoundsTransform({
        viewport: readViewport(),
        bounds,
        maxScale: opts.maxScale ?? CAMERA_CONFIG.defaultFocusScale,
        padding: opts.padding ?? CAMERA_CONFIG.topicFocusPadding,
      });
    },
    zoomIn: () => zoomAroundCenter(CAMERA_CONFIG.zoomInFactor),
    zoomOut: () => zoomAroundCenter(CAMERA_CONFIG.zoomOutFactor),
    dispose,
  };
}

export { createPixiCamera };
export type { CameraTransform, FocusBoundsOptions, PixiCameraController, PixiCameraOptions };
