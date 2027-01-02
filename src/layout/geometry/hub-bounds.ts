import {
  TOPIC_HUB_H,
  TOPIC_HUB_TAB_H,
  TOPIC_HUB_W,
} from '../../config/layout-config.ts';

interface AABB {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface HubBoxExtents {
  halfWidth: number;
  halfHeight: number;
  centerOffsetY: number;
  topExtent: number;
  bottomExtent: number;
}

const HUB_HALF_W = TOPIC_HUB_W / 2;
const HUB_TOP_EXTENT = TOPIC_HUB_H / 2 + TOPIC_HUB_TAB_H;
const HUB_BOT_EXTENT = TOPIC_HUB_H / 2;

/**
 * Exact asymmetric AABB of a stepped-tab topic hub centered at (x, y),
 * covering [-72s, +72s] in X and [-85s, +68s] in Y (including the +17s top tab).
 */
function getHubAabb(x: number, y: number, scale = 1, pad = 0): AABB {
  const { halfWidth, topExtent, bottomExtent } = getHubBoxExtents(scale, pad);

  return {
    left: x - halfWidth,
    right: x + halfWidth,
    top: y - topExtent,
    bottom: y + bottomExtent,
  };
}

function getHubBoxExtents(scale = 1, pad = 0): HubBoxExtents {
  const halfWidth = HUB_HALF_W * scale + pad;
  const topExtent = HUB_TOP_EXTENT * scale + pad;
  const bottomExtent = HUB_BOT_EXTENT * scale + pad;
  const halfHeight = (topExtent + bottomExtent) / 2;
  const centerOffsetY = (bottomExtent - topExtent) / 2;

  return { halfWidth, halfHeight, centerOffsetY, topExtent, bottomExtent };
}

export { getHubAabb, getHubBoxExtents };
export type { AABB, HubBoxExtents };
