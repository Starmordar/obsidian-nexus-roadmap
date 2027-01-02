import { Application, Container } from 'pixi.js';

import { createPixiCamera } from './camera/create-pixi-camera.ts';
import type { PixiCameraController } from './camera/create-pixi-camera.ts';
import { createSvgTextureCache } from './draw/create-svg-texture-cache.ts';
import { preloadGraphFonts } from './draw/create-text-elements.ts';
import { createGraphScene } from './scene/create-graph-scene.ts';
import type {
  PixiGraphEngine,
  PixiGraphEngineOptions,
  RebuildPixiGraphOptions,
  SyncPixiVisualStateOptions,
} from './scene/scene-types.ts';

const APP_DESTROY_OPTIONS = { removeView: true, releaseGlobalResources: true };

function createPixiGraphEngine(options: PixiGraphEngineOptions): PixiGraphEngine {
  const { canvasWrapper, getLayoutMetrics, getScrollZoomStep, onCanvasClick } = options;
  const doc = canvasWrapper.ownerDocument;
  const app = new Application();
  const worldContainer = new Container({ isRenderGroup: true });
  const textureCache = createSvgTextureCache();
  const scene = createGraphScene({ textureCache, handlers: options });

  let camera: PixiCameraController | null = null;
  let isInitialized = false;
  let isDestroyed = false;

  function handleVisibilityChange(): void {
    if (!isInitialized || isDestroyed) return;
    if (doc.hidden) app.stop();
    else app.start();
  }

  async function init(): Promise<void> {
    if (isInitialized || isDestroyed) return;
    const hostWin = doc.defaultView ?? window;

    await Promise.all([
      preloadGraphFonts(doc),
      app.init({
        width: Math.max(1, canvasWrapper.clientWidth),
        height: Math.max(1, canvasWrapper.clientHeight),
        backgroundAlpha: 0,
        antialias: true,
        autoDensity: true,
        resolution: Math.min(hostWin.devicePixelRatio || 1, 2),
        preference: 'webgl',
        eventFeatures: { move: true, click: true, globalMove: false, wheel: false },
      }),
    ]);

    if (isDestroyed) {
      app.destroy(APP_DESTROY_OPTIONS, { children: true });
      return;
    }

    app.canvas.classList.add('cr-skill-canvas');
    app.canvas.addEventListener('mouseleave', scene.clearHover);
    doc.addEventListener('visibilitychange', handleVisibilityChange);
    canvasWrapper.insertBefore(app.canvas, canvasWrapper.firstChild);

    worldContainer.addChild(scene.container);
    app.stage.addChild(worldContainer);

    camera = createPixiCamera({
      canvas: app.canvas,
      canvasWrapper,
      worldContainer,
      getLayoutMetrics,
      getScrollZoomStep,
      isPointerOverInteractiveNode: scene.isPointerOverInteractiveNode,
      onCanvasClick,
    });

    app.ticker.add(ticker => {
      if (isDestroyed || doc.hidden) return;
      const dt = ticker.deltaMS / 1000;
      camera?.tick(dt);
      scene.syncZoom(worldContainer.scale.x);
      scene.tick(dt);
    });

    isInitialized = true;
    if (doc.hidden) app.stop();
  }

  function handleResize(): void {
    if (!isInitialized || isDestroyed) return;
    const width = canvasWrapper.clientWidth;
    const height = canvasWrapper.clientHeight;
    if (width <= 0 || height <= 0) return;
    if (width === app.screen.width && height === app.screen.height) return;

    app.renderer.resize(width, height);
    camera?.handleResize();
    // Synchronously redraw into the resized WebGL buffer before browser paint to prevent flicker.
    app.render();
  }

  function destroy(): void {
    if (isDestroyed) return;
    isDestroyed = true;
    camera?.dispose();
    camera = null;
    scene.destroy();
    textureCache.destroy();

    if (!isInitialized) {
      if (!worldContainer.destroyed) worldContainer.destroy({ children: true });
      return;
    }
    doc.removeEventListener('visibilitychange', handleVisibilityChange);
    app.canvas.removeEventListener('mouseleave', scene.clearHover);
    app.destroy(APP_DESTROY_OPTIONS, { children: true });
    isInitialized = false;
  }

  return {
    init,
    rebuild: opts => {
      if (!isInitialized || isDestroyed) return;
      scene.rebuild(opts);
      scene.syncZoom(worldContainer.scale.x);
    },
    syncVisualState: opts => {
      if (!isDestroyed) scene.syncVisualState(opts);
    },
    handleResize,
    resetCamera: opts => camera?.reset(opts),
    focusOn: (x, y, scale) => camera?.focusOn(x, y, scale),
    focusBounds: (bounds, opts) => camera?.focusBounds(bounds, opts),
    zoomIn: () => camera?.zoomIn(),
    zoomOut: () => camera?.zoomOut(),
    destroy,
  };
}

export { createPixiGraphEngine };
export type {
  PixiGraphEngine,
  PixiGraphEngineOptions,
  RebuildPixiGraphOptions,
  SyncPixiVisualStateOptions,
};
