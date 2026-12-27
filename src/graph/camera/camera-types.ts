import type { Container } from 'pixi.js';

import type { FocusBounds } from '../../layout/get-topic-focus-bounds.ts';
import type { ComputedLayoutMetrics } from '../../model/roadmap-types.ts';

interface CameraTransform {
  x: number;
  y: number;
  scale: number;
}

interface ViewportSize {
  width: number;
  height: number;
}

interface FocusBoundsOptions {
  maxScale?: number;
  padding?: number;
}

interface FocusTransformOptions {
  viewport: ViewportSize;
  worldX: number;
  worldY: number;
  scale: number;
}

interface FocusBoundsTransformOptions {
  viewport: ViewportSize;
  bounds: FocusBounds;
  maxScale: number;
  padding: number;
}

interface ZoomAroundPointOptions {
  base: CameraTransform;
  anchorX: number;
  anchorY: number;
  newScale: number;
}

interface StepCameraLerpOptions {
  current: CameraTransform;
  target: CameraTransform;
  deltaSeconds: number;
}

interface ApplyViewportResizeShiftOptions {
  camera: CameraTransform;
  target: CameraTransform | null;
  previous: ViewportSize;
  next: ViewportSize;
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

export type {
  ApplyViewportResizeShiftOptions,
  CameraTransform,
  FocusBoundsOptions,
  FocusBoundsTransformOptions,
  FocusTransformOptions,
  PixiCameraController,
  PixiCameraOptions,
  StepCameraLerpOptions,
  ViewportSize,
  ZoomAroundPointOptions,
};
