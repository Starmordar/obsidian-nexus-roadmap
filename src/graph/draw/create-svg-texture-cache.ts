import { CanvasSource, DOMAdapter, Sprite, Texture } from 'pixi.js';

interface SvgStencilSpec {
  innerSvg: string;
  color: string;
  strokeOutlineColor?: string;
}

interface CreateIconSpriteOptions extends SvgStencilSpec {
  size: number;
  x?: number;
  y?: number;
}

interface LoadSvgTextureOptions extends SvgStencilSpec {
  key: string;
}

interface SvgTextureCache {
  createIconSprite: (options: CreateIconSpriteOptions) => Sprite;
  destroy: () => void;
}

const RASTER_SIZE_PX = 256;

/**
 * Rasterizes 100×100 SVG stencils into uncached high-resolution PixiJS Textures
 * keyed by `(innerSvg, color, strokeOutlineColor)` so cutouts render cleanly.
 */
function createSvgTextureCache(): SvgTextureCache {
  const textures = new Map<string, Texture>();
  const pendingLoads = new Map<string, Promise<Texture | null>>();
  let isDestroyed = false;

  function createIconSprite({
    innerSvg,
    color,
    size,
    x = 0,
    y = 0,
    strokeOutlineColor,
  }: CreateIconSpriteOptions): Sprite {
    const key = `${hashSvg(innerSvg)}::${color}::${strokeOutlineColor ?? ''}`;
    const cached = textures.get(key);
    const sprite = new Sprite({
      texture: cached ?? Texture.EMPTY,
      anchor: 0.5,
      x,
      y,
      width: size,
      height: size,
      eventMode: 'none',
    });

    if (!cached && !isDestroyed) {
      void loadSvgTexture({ key, innerSvg, color, strokeOutlineColor }).then(texture => {
        if (!texture || isDestroyed || sprite.destroyed) return;
        sprite.texture = texture;
        sprite.setSize(size, size);
      });
    }

    return sprite;
  }

  function loadSvgTexture({
    key,
    innerSvg,
    color,
    strokeOutlineColor,
  }: LoadSvgTextureOptions): Promise<Texture | null> {
    const existing = pendingLoads.get(key);
    if (existing) return existing;

    const promise = rasterizeSvgToTexture({ innerSvg, color, strokeOutlineColor })
      .then(texture => {
        pendingLoads.delete(key);
        if (!texture) return null;
        if (isDestroyed) {
          texture.destroy(true);
          return null;
        }
        textures.set(key, texture);
        return texture;
      })
      .catch(() => {
        pendingLoads.delete(key);
        return null;
      });

    pendingLoads.set(key, promise);
    return promise;
  }

  function destroy(): void {
    if (isDestroyed) return;
    isDestroyed = true;
    for (const texture of textures.values()) texture.destroy(true);
    textures.clear();
    pendingLoads.clear();
  }

  return { createIconSprite, destroy };
}

function hashSvg(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function rasterizeSvgToTexture({
  innerSvg,
  color,
  strokeOutlineColor,
}: SvgStencilSpec): Promise<Texture | null> {
  return new Promise(resolve => {
    const outlineLayer = strokeOutlineColor
      ? `<g style="color: ${strokeOutlineColor};" stroke="${strokeOutlineColor}" stroke-width="2.4" stroke-linejoin="round">${innerSvg}</g>`
      : '';
    const svgDoc = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${RASTER_SIZE_PX}" height="${RASTER_SIZE_PX}">`,
      outlineLayer,
      `<g style="color: ${color};">${innerSvg}</g>`,
      '</svg>',
    ].join('');

    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      const canvas = DOMAdapter.get().createCanvas(RASTER_SIZE_PX, RASTER_SIZE_PX);
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(null);

      ctx.clearRect(0, 0, RASTER_SIZE_PX, RASTER_SIZE_PX);
      ctx.drawImage(img, 0, 0, RASTER_SIZE_PX, RASTER_SIZE_PX);
      // Construct an uncached Texture/CanvasSource owned exclusively by SvgTextureCache.
      resolve(new Texture({ source: new CanvasSource({ resource: canvas }) }));
    };
    img.onerror = () => resolve(null);
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgDoc)}`;
  });
}

export { createSvgTextureCache };
export type { CreateIconSpriteOptions, SvgTextureCache };
