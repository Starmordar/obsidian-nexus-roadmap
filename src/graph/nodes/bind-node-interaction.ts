import type { Container, FederatedPointerEvent, Graphics, Polygon, Rectangle } from 'pixi.js';

import type { SelectedTarget } from '../../model/roadmap-types.ts';
import type { NodesLayerEventHandlers } from '../scene/scene-types.ts';

interface BindNodeHoverOptions {
  container: Container;
  type: SelectedTarget['type'];
  id: string;
  hoverFrame: Graphics;
  handlers: NodesLayerEventHandlers;
}

interface BindInteractiveNodeOptions extends BindNodeHoverOptions {
  hitArea: Polygon | Rectangle;
}

function bindInteractiveNode({
  container,
  hitArea,
  type,
  id,
  hoverFrame,
  handlers,
}: BindInteractiveNodeOptions): void {
  container.eventMode = 'static';
  container.interactiveChildren = false;
  container.cursor = 'pointer';
  container.hitArea = hitArea;

  container.on('pointertap', (event: FederatedPointerEvent) => {
    if (event.button !== 0 || !extractCanvasMouseEvent(event)) return;
    event.stopPropagation();
    handlers.onSelectNode({ type, id } as SelectedTarget);
  });

  bindNodeHover({ container, type, id, hoverFrame, handlers });
}

function bindNodeHover({ container, type, id, hoverFrame, handlers }: BindNodeHoverOptions): void {
  container.on('pointerover', (event: FederatedPointerEvent) => {
    const native = extractCanvasMouseEvent(event);
    if (!native) return;
    hoverFrame.visible = true;
    handlers.onHoverNode(type, id, native);
  });

  container.on('pointermove', (event: FederatedPointerEvent) => {
    const native = extractCanvasMouseEvent(event);
    if (!native) {
      if (hoverFrame.visible) {
        hoverFrame.visible = false;
        handlers.onLeaveNode();
      }
      return;
    }
    handlers.onMoveTooltip(native);
  });

  container.on('pointerout', () => {
    hoverFrame.visible = false;
    handlers.onLeaveNode();
  });
}

function extractCanvasMouseEvent(event: FederatedPointerEvent): MouseEvent | null {
  const native = event.nativeEvent as MouseEvent | undefined;
  if (!native || typeof native.clientX !== 'number' || typeof native.clientY !== 'number') {
    return null;
  }

  // PixiJS v8 listens at window level, so overlays (search modal, header, menus)
  // can still hit-test nodes underneath unless we verify the target is our canvas.
  const target = native.target as { tagName?: string; classList?: DOMTokenList } | null;
  if (target?.tagName !== 'CANVAS' || !target.classList?.contains('cr-skill-canvas')) {
    return null;
  }

  return native;
}

function buildNodeKey(type: string, id: string): string {
  return `${type}:${id}`;
}

export { bindInteractiveNode, bindNodeHover, buildNodeKey, extractCanvasMouseEvent };
export type { BindInteractiveNodeOptions, BindNodeHoverOptions };
