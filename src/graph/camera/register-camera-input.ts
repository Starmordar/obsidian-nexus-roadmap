import { CAMERA_CONFIG } from '../../config/layout-config.ts';

interface CameraInputBindingsOptions {
  canvas: HTMLCanvasElement;
  hostWin: Window;
  getScrollZoomStep: () => number;
  isPointerOverInteractiveNode: () => boolean;
  onCanvasClick?: () => void;
  getTransform: () => { x: number; y: number; scale: number };
  onCancelAnimation: () => void;
  onPanTo: (x: number, y: number, hasDragged: boolean) => void;
  onZoomAtPoint: (screenX: number, screenY: number, newScale: number) => void;
}

const CANVAS_CLICK_DRAG_THRESHOLD_PX = 5;

/**
 * Binds native DOM pan-drag and cursor-anchored wheel zoom listeners onto the
 * PixiJS canvas (using `{ passive: false }` on wheel to prevent host scrolling).
 */
function registerCameraInput({
  canvas,
  hostWin,
  getScrollZoomStep,
  isPointerOverInteractiveNode,
  onCanvasClick,
  getTransform,
  onCancelAnimation,
  onPanTo,
  onZoomAtPoint,
}: CameraInputBindingsOptions): () => void {
  let isDragging = false;
  let dragStart = { x: 0, y: 0 };
  let pointerDownPos = { x: 0, y: 0 };

  canvas.addEventListener('mousedown', handleMouseDown);
  canvas.addEventListener('wheel', handleWheel, { passive: false });
  hostWin.addEventListener('mousemove', handleWindowMouseMove);
  hostWin.addEventListener('mouseup', handleWindowMouseUp);

  function handleMouseDown(event: MouseEvent): void {
    if (event.button !== 0 || isPointerOverInteractiveNode()) return;

    onCancelAnimation();
    isDragging = true;
    canvas.classList.add('cr-dragging');
    const current = getTransform();
    pointerDownPos = { x: event.clientX, y: event.clientY };
    dragStart = { x: event.clientX - current.x, y: event.clientY - current.y };
  }

  function handleWindowMouseMove(event: MouseEvent): void {
    if (!isDragging) return;

    const dragDistance = Math.hypot(
      event.clientX - pointerDownPos.x,
      event.clientY - pointerDownPos.y,
    );
    onPanTo(
      event.clientX - dragStart.x,
      event.clientY - dragStart.y,
      dragDistance >= CANVAS_CLICK_DRAG_THRESHOLD_PX,
    );
  }

  function handleWindowMouseUp(event: MouseEvent): void {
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

  function handleWheel(event: WheelEvent): void {
    event.preventDefault();
    onCancelAnimation();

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
    const current = getTransform();
    const newScale = Math.max(
      CAMERA_CONFIG.minScale,
      Math.min(CAMERA_CONFIG.maxScale, current.scale * factor),
    );

    onZoomAtPoint(mx, my, newScale);
  }

  return () => {
    canvas.removeEventListener('mousedown', handleMouseDown);
    canvas.removeEventListener('wheel', handleWheel);
    hostWin.removeEventListener('mousemove', handleWindowMouseMove);
    hostWin.removeEventListener('mouseup', handleWindowMouseUp);
  };
}

export { registerCameraInput };
export type { CameraInputBindingsOptions };
