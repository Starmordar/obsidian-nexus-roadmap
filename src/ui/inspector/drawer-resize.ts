import type { Attachment } from 'svelte/attachments';

import { DRAWER_RESIZE_CONFIG } from '../../config/layout-config.ts';

interface DrawerResizerOptions {
  getDrawerEl: () => HTMLElement | undefined;
  getViewportWidth: () => number;
  onDragWidth: (width: number | null) => void;
  onResizingChange: (isResizing: boolean) => void;
  onCommitWidth: (width: number, isManual: boolean) => void;
}

function clampResponsiveWidth(
  requestedWidth: number,
  viewportWidth: number,
  allowWideOverride: boolean,
): number {
  if (allowWideOverride || viewportWidth <= 0) return requestedWidth;
  const { minWidth, responsiveMaxRatio } = DRAWER_RESIZE_CONFIG;
  const responsiveCap = Math.max(minWidth, Math.floor(viewportWidth * responsiveMaxRatio));

  return Math.min(requestedWidth, responsiveCap);
}

function clampDrawerWidth(requestedWidth: number, viewportWidth: number): number {
  const { minWidth, maxWorkspaceRatio, minCanvasWidth } = DRAWER_RESIZE_CONFIG;
  if (viewportWidth <= 0) return Math.max(minWidth, Math.round(requestedWidth));

  const maxByRatio = Math.floor(viewportWidth * maxWorkspaceRatio);
  const maxByCanvas = viewportWidth - minCanvasWidth;
  const maxWidth = Math.max(minWidth, Math.min(maxByRatio, maxByCanvas));

  return Math.max(minWidth, Math.min(maxWidth, Math.round(requestedWidth)));
}

/**
 * Svelte 5 attachment wiring drag-to-resize and double-click reset on the
 * inspector drawer's resize handle with automatic listener cleanup on unmount.
 */
function drawerResizer({
  getDrawerEl,
  getViewportWidth,
  onDragWidth,
  onResizingChange,
  onCommitWidth,
}: DrawerResizerOptions): Attachment<HTMLElement> {
  return handleEl => {
    const hostWin = handleEl.ownerDocument.defaultView ?? window;
    let activeCleanup: (() => void) | null = null;

    function handleMouseDown(event: MouseEvent) {
      const drawerEl = getDrawerEl();
      if (event.button !== 0 || !drawerEl) return;
      event.preventDefault();

      const startX = event.clientX;
      const startWidth = drawerEl.getBoundingClientRect().width;
      let pendingWidth = Math.round(startWidth);

      onDragWidth(pendingWidth);
      onResizingChange(true);

      function handleMove(moveEvent: MouseEvent) {
        const deltaX = startX - moveEvent.clientX;
        pendingWidth = clampDrawerWidth(startWidth + deltaX, getViewportWidth());
        onDragWidth(pendingWidth);
      }

      function cleanup() {
        hostWin.removeEventListener('mousemove', handleMove);
        hostWin.removeEventListener('mouseup', handleUp);
        hostWin.removeEventListener('blur', handleUp);
        activeCleanup = null;
        onDragWidth(null);
        onResizingChange(false);
      }

      function handleUp() {
        cleanup();
        onCommitWidth(pendingWidth, true);
      }

      activeCleanup?.();
      activeCleanup = cleanup;
      hostWin.addEventListener('mousemove', handleMove);
      hostWin.addEventListener('mouseup', handleUp);
      hostWin.addEventListener('blur', handleUp);
    }

    function handleDoubleClick() {
      const resetWidth = clampDrawerWidth(
        DRAWER_RESIZE_CONFIG.defaultWidth,
        getViewportWidth(),
      );
      onCommitWidth(resetWidth, false);
    }

    handleEl.addEventListener('mousedown', handleMouseDown);
    handleEl.addEventListener('dblclick', handleDoubleClick);

    return () => {
      activeCleanup?.();
      handleEl.removeEventListener('mousedown', handleMouseDown);
      handleEl.removeEventListener('dblclick', handleDoubleClick);
    };
  };
}

function resetDrawerBodyScroll(scrollKey: string): Attachment<HTMLElement> {
  return drawerEl => {
    void scrollKey;
    const bodyEl = drawerEl.querySelector<HTMLElement>('.cr-drawer-body');
    if (bodyEl) bodyEl.scrollTop = 0;
  };
}

export { clampDrawerWidth, clampResponsiveWidth, drawerResizer, resetDrawerBodyScroll };
export type { DrawerResizerOptions };
