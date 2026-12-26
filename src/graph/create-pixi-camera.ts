import type { Container } from 'pixi.js';

import { CAMERA_CONFIG } from '../config/layout-config.ts';
import type { FocusBounds } from '../layout/get-topic-focus-bounds.ts';
import type { ComputedLayoutMetrics } from '../model/roadmap-types.ts';

interface CameraTransform {
  x: number;
  y: number;
  scale: number;
}

interface PixiCameraOptions {
  canvas: HTMLCanvasElement;
  canvasWrapper: HTMLElement;
  worldContainer: Container;
  getLayoutMetrics: () => ComputedLayoutMetrics;
  getScrollZoomStep: () => number;
  isPointerOverInteractiveNode: () => boolean;
  onCanvasClick?: () => void;
}

interface FocusBoundsOptions {
  maxScale?: number;
  padding?: number;
}

interface PixiCameraController {
  getState: () => CameraTransform;
  apply: () => void;
  tick: (deltaSeconds: number) => void;
  reset: (options?: { animate?: boolean }) => void;
  handleResize: () => void;
  focusOn: (worldX: number, worldY: number, targetScale?: number) => void;
  focusBounds: (bounds: FocusBounds, options?: FocusBoundsOptions) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  dispose: () => void;
}

const CANVAS_CLICK_DRAG_THRESHOLD_PX = 5;
const CAMERA_LERP_SPEED = 14;
const CAMERA_EPSILON_POS = 0.25;
const CAMERA_EPSILON_SCALE = 0.0008;

function createPixiCamera({
  canvas,
  canvasWrapper,
  worldContainer,
  getLayoutMetrics,
  getScrollZoomStep,
  isPointerOverInteractiveNode,
  onCanvasClick,
}: PixiCameraOptions): PixiCameraController {
  const hostWin = canvasWrapper.ownerDocument.defaultView ?? window;
  const camera: CameraTransform = { x: 0, y: 0, scale: CAMERA_CONFIG.initialScale };
  let animationTarget: CameraTransform | null = null;
  let isDragging = false;
  let hasUserAdjusted = false;
  let lastViewportSize = {
    width: canvasWrapper.clientWidth,
    height: canvasWrapper.clientHeight,
  };
  let dragStart = { x: 0, y: 0 };
  let pointerDownPos = { x: 0, y: 0 };

  canvas.addEventListener('mousedown', handleMouseDown);
  canvas.addEventListener('wheel', handleWheel, { passive: false });
  hostWin.addEventListener('mousemove', handleWindowMouseMove);
  hostWin.addEventListener('mouseup', handleWindowMouseUp);

  function getState(): CameraTransform {
    return { ...camera };
  }

  function apply() {
    worldContainer.position.set(camera.x, camera.y);
    worldContainer.scale.set(camera.scale);
  }

  function tick(deltaSeconds: number) {
    if (!animationTarget) return;

    const alpha = 1 - Math.exp(-CAMERA_LERP_SPEED * Math.min(deltaSeconds, 0.08));
    camera.x += (animationTarget.x - camera.x) * alpha;
    camera.y += (animationTarget.y - camera.y) * alpha;
    camera.scale += (animationTarget.scale - camera.scale) * alpha;

    const isSettled =
      Math.abs(animationTarget.x - camera.x) < CAMERA_EPSILON_POS &&
      Math.abs(animationTarget.y - camera.y) < CAMERA_EPSILON_POS &&
      Math.abs(animationTarget.scale - camera.scale) < CAMERA_EPSILON_SCALE;

    if (isSettled) {
      camera.x = animationTarget.x;
      camera.y = animationTarget.y;
      camera.scale = animationTarget.scale;
      animationTarget = null;
    }

    apply();
  }

  function reset({ animate = false }: { animate?: boolean } = {}) {
    const rawWidth = canvasWrapper.clientWidth;
    const rawHeight = canvasWrapper.clientHeight;
    const width = rawWidth || CAMERA_CONFIG.fallbackWidth;
    const height = rawHeight || CAMERA_CONFIG.fallbackHeight;
    const diameter = getLayoutMetrics().maxRadius * 2;
    const fittedScale = (Math.min(width, height) * CAMERA_CONFIG.resetViewportFill) / diameter;
    const targetScale = Math.max(
      CAMERA_CONFIG.resetMinScale,
      Math.min(CAMERA_CONFIG.resetMaxScale, fittedScale),
    );
    const target = {
      x: width / 2,
      y: height / 2,
      scale: targetScale,
    };

    hasUserAdjusted = false;
    if (rawWidth > 0 && rawHeight > 0) {
      lastViewportSize = { width: rawWidth, height: rawHeight };
    }

    if (animate) {
      animationTarget = target;
      return;
    }

    animationTarget = null;
    camera.x = target.x;
    camera.y = target.y;
    camera.scale = target.scale;
    apply();
  }

  function handleResize() {
    const width = canvasWrapper.clientWidth;
    const height = canvasWrapper.clientHeight;
    if (width <= 0 || height <= 0) return;

    if (!hasUserAdjusted) {
      reset({ animate: false });
      return;
    }

    if (lastViewportSize.width > 0 && lastViewportSize.height > 0) {
      const dx = (width - lastViewportSize.width) / 2;
      const dy = (height - lastViewportSize.height) / 2;
      if (dx !== 0 || dy !== 0) {
        camera.x += dx;
        camera.y += dy;
        if (animationTarget) {
          animationTarget.x += dx;
          animationTarget.y += dy;
        }
        apply();
      }
    }
    lastViewportSize = { width, height };
  }

  function focusOn(
    worldX: number,
    worldY: number,
    targetScale = CAMERA_CONFIG.defaultFocusScale,
  ) {
    const rawWidth = canvasWrapper.clientWidth;
    const rawHeight = canvasWrapper.clientHeight;
    const width = rawWidth || CAMERA_CONFIG.fallbackWidth;
    const height = rawHeight || CAMERA_CONFIG.fallbackHeight;

    hasUserAdjusted = true;
    if (rawWidth > 0 && rawHeight > 0) {
      lastViewportSize = { width: rawWidth, height: rawHeight };
    }

    animationTarget = {
      scale: targetScale,
      x: width / 2 - worldX * targetScale,
      y: height / 2 - worldY * targetScale,
    };
  }

  function focusBounds(
    bounds: FocusBounds,
    {
      maxScale = CAMERA_CONFIG.defaultFocusScale,
      padding = CAMERA_CONFIG.topicFocusPadding,
    }: FocusBoundsOptions = {},
  ) {
    const rawWidth = canvasWrapper.clientWidth;
    const rawHeight = canvasWrapper.clientHeight;
    const width = rawWidth || CAMERA_CONFIG.fallbackWidth;
    const height = rawHeight || CAMERA_CONFIG.fallbackHeight;

    const boundsWidth = Math.max(1, bounds.maxX - bounds.minX);
    const boundsHeight = Math.max(1, bounds.maxY - bounds.minY);
    const availWidth = Math.max(120, width - padding * 2);
    const availHeight = Math.max(120, height - padding * 2);
    const fitScale = Math.min(availWidth / boundsWidth, availHeight / boundsHeight);
    const targetScale = Math.max(CAMERA_CONFIG.minScale, Math.min(maxScale, fitScale));
    const centerX = (bounds.minX + bounds.maxX) / 2;
    const centerY = (bounds.minY + bounds.maxY) / 2;

    focusOn(centerX, centerY, targetScale);
  }

  function zoomIn() {
    hasUserAdjusted = true;
    zoomAroundCenter(CAMERA_CONFIG.zoomInFactor);
  }

  function zoomOut() {
    hasUserAdjusted = true;
    zoomAroundCenter(CAMERA_CONFIG.zoomOutFactor);
  }

  function zoomAroundCenter(factor: number) {
    const width = canvasWrapper.clientWidth || CAMERA_CONFIG.fallbackWidth;
    const height = canvasWrapper.clientHeight || CAMERA_CONFIG.fallbackHeight;
    const base = animationTarget ?? camera;
    const newScale = Math.max(
      CAMERA_CONFIG.minScale,
      Math.min(CAMERA_CONFIG.maxScale, base.scale * factor),
    );
    animationTarget = {
      scale: newScale,
      x: width / 2 - (width / 2 - base.x) * (newScale / base.scale),
      y: height / 2 - (height / 2 - base.y) * (newScale / base.scale),
    };
  }

  function handleMouseDown(event: MouseEvent) {
    if (event.button !== 0) return;
    if (isPointerOverInteractiveNode()) return;

    animationTarget = null;
    isDragging = true;
    canvas.classList.add('cr-dragging');
    pointerDownPos = { x: event.clientX, y: event.clientY };
    dragStart = { x: event.clientX - camera.x, y: event.clientY - camera.y };
  }

  function handleWindowMouseMove(event: MouseEvent) {
    if (!isDragging) return;

    const dragDistance = Math.hypot(
      event.clientX - pointerDownPos.x,
      event.clientY - pointerDownPos.y,
    );
    if (dragDistance >= CANVAS_CLICK_DRAG_THRESHOLD_PX) {
      hasUserAdjusted = true;
    }

    camera.x = event.clientX - dragStart.x;
    camera.y = event.clientY - dragStart.y;
    apply();
  }

  function handleWindowMouseUp(event: MouseEvent) {
    if (!isDragging) return;
    isDragging = false;
    canvas.classList.remove('cr-dragging');

    const dragDistance = Math.hypot(
      event.clientX - pointerDownPos.x,
      event.clientY - pointerDownPos.y,
    );
    if (dragDistance < CANVAS_CLICK_DRAG_THRESHOLD_PX) {
      onCanvasClick?.();
    }
  }

  function handleWheel(event: WheelEvent) {
    event.preventDefault();
    animationTarget = null;

    const rect = canvas.getBoundingClientRect();
    const mx = event.clientX - rect.left;
    const my = event.clientY - rect.top;

    let deltaPx = event.deltaY;
    if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) deltaPx *= 16;
    else if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) deltaPx *= 100;
    if (event.ctrlKey) deltaPx *= 2.5;

    const stepPct = Math.max(1, Math.min(25, getScrollZoomStep() || 6));
    const normalizedNotches = Math.max(-1.2, Math.min(1.2, deltaPx / 100));
    const factor = Math.pow(1 + stepPct / 100, -normalizedNotches);

    const newScale = Math.max(
      CAMERA_CONFIG.minScale,
      Math.min(CAMERA_CONFIG.maxScale, camera.scale * factor),
    );
    camera.x = mx - (mx - camera.x) * (newScale / camera.scale);
    camera.y = my - (my - camera.y) * (newScale / camera.scale);
    camera.scale = newScale;
    hasUserAdjusted = true;
    apply();
  }

  function dispose() {
    canvas.removeEventListener('mousedown', handleMouseDown);
    canvas.removeEventListener('wheel', handleWheel);
    hostWin.removeEventListener('mousemove', handleWindowMouseMove);
    hostWin.removeEventListener('mouseup', handleWindowMouseUp);
  }

  return {
    getState,
    apply,
    tick,
    reset,
    handleResize,
    focusOn,
    focusBounds,
    zoomIn,
    zoomOut,
    dispose,
  };
}

export { createPixiCamera };
export type {
  CameraTransform,
  FocusBoundsOptions,
  PixiCameraController,
  PixiCameraOptions,
};
