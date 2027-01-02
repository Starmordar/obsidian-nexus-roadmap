import { Container, Graphics, Polygon } from 'pixi.js';

import { PILL_H, PILL_W } from '../../../config/layout-config.ts';
import { splitSectionLabel } from '../../../format/format-pill-label.ts';
import { getSectionStats } from '../../../model/get-roadmap-stats.ts';
import { getSectionPillOpacity } from '../../../model/resolve-graph-highlight.ts';
import type { GraphHighlightMode } from '../../../model/resolve-graph-highlight.ts';
import type { RoadmapSection, SelectedTarget } from '../../../model/roadmap-types.ts';
import type { GraphTheme } from '../../../theme/theme-types.ts';
import { createCrispText } from '../../draw/create-text-elements.ts';
import { buildSelectionOverlays } from '../../draw/draw-node-primitives.ts';
import { parseHexColor, parseSvgPathVertices } from '../../draw/parse-graph-geometry.ts';
import type {
  NodesLayerEventHandlers,
  NodeVisualRef,
  PillLodRef,
} from '../../scene/scene-types.ts';
import { bindInteractiveNode } from '../bind-node-interaction.ts';

import { addPillTitleLines, addSectionHeaderChips } from './build-section-pill-parts.ts';
import { drawSectionPillFrame } from './draw-section-pill-frame.ts';

interface BuildSectionPillOptions {
  section: RoadmapSection;
  selectedTarget: SelectedTarget;
  highlightMode: GraphHighlightMode;
  theme: GraphTheme;
  handlers: NodesLayerEventHandlers;
  pulsingTargets: Container[];
}

interface BuildSectionPillResult extends NodeVisualRef {
  lod: PillLodRef;
}

function buildSectionPillNode({
  section,
  selectedTarget,
  highlightMode,
  theme,
  handlers,
  pulsingTargets,
}: BuildSectionPillOptions): BuildSectionPillResult {
  const stats = getSectionStats(section);
  const isNice = section.priority === 'nice_to_have';
  const statusTheme = theme.palette.getStatusTheme({
    done: stats.done,
    total: stats.total,
    needsReview: section.needsReview,
    isNice,
  });
  const { pill } = theme.palette;
  const contentLeft = -PILL_W / 2 + (isNice ? 12 : 10);
  const contentRight = PILL_W / 2 - 10;
  const barWidth = contentRight - contentLeft;
  const barFillWidth = stats.isEmpty ? 0 : Math.max(0, Math.round(barWidth * stats.pct));
  const frameVerts = parseSvgPathVertices(
    theme.shapes.sectionPillFrame({ width: PILL_W, height: PILL_H }),
  );

  const frame = drawSectionPillFrame({
    frameVerts,
    isNice,
    needsReview: section.needsReview,
    contentLeft,
    barWidth,
    barFillWidth,
    statusTheme,
    theme,
  });

  // Pre-tessellated macro status block revealed at very zoomed-out LOD (< 0.25x).
  const macroColor = parseHexColor(isNice && statusTheme.key === 'not_started' ? pill.niceStripe : statusTheme.border);
  const macroBlock = new Graphics({ eventMode: 'none', visible: false })
    .poly(frameVerts, true)
    .fill({ color: macroColor, alpha: 0.34 })
    .stroke({ color: macroColor, width: 3.4, alpha: 0.95 })
    .rect(-PILL_W / 2 + 12, -5, Math.max(18, Math.round((PILL_W - 24) * (stats.isEmpty ? 0.25 : Math.max(0.25, stats.pct)))), 10)
    .fill({ color: parseHexColor(statusTheme.bar), alpha: 0.9 });

  const detailContainer = new Container({ eventMode: 'none', interactiveChildren: false });

  const { num, title } = splitSectionLabel(section.label);
  const container = new Container({
    x: section.x,
    y: section.y,
    alpha: getSectionPillOpacity({
      mode: highlightMode,
      topicId: section.topicId,
      needsReview: section.needsReview,
    }),
  });
  container.addChild(frame, macroBlock, detailContainer);

  addSectionHeaderChips({
    container: detailContainer,
    num,
    isNice,
    needsReview: section.needsReview,
    contentLeft,
    statusTheme,
    theme,
    pulsingTargets,
  });

  const fracText = stats.isEmpty
    ? theme.labels.stubText
    : stats.done === stats.total
      ? `✓ ${stats.done}/${stats.total}`
      : `${stats.done}/${stats.total}`;
  const fracColor = stats.isEmpty
    ? isNice
      ? pill.emptyNiceFrac
      : pill.emptyDefaultFrac
    : statusTheme.art;
  detailContainer.addChild(
    createCrispText({
      text: fracText,
      style: { fontFamily: theme.fonts.mono, fontSize: 10, fontWeight: '700', fill: fracColor },
      anchorX: 1,
      anchorY: 0.5,
      x: contentRight,
      y: -PILL_H / 2 + 11.5,
    }),
  );

  addPillTitleLines({
    container: detailContainer,
    title,
    contentLeft,
    textFill: statusTheme.text,
    theme,
  });

  const selectedHex =
    statusTheme.key === 'unmapped' || statusTheme.key === 'not_started'
      ? isNice
        ? pill.optChipBorder
        : pill.selectedStroke
      : statusTheme.border;
  const { hoverFrame, selectionFrame } = buildSelectionOverlays({
    vertices: frameVerts,
    color: parseHexColor(selectedHex),
    hoverWidth: 2.8,
    selectionWidth: 3.3,
    hoverAlpha: 0.5,
    isSelected: selectedTarget.type === 'section' && selectedTarget.id === section.id,
  });
  container.addChild(hoverFrame, selectionFrame);

  bindInteractiveNode({
    container,
    hitArea: new Polygon(frameVerts),
    type: 'section',
    id: section.id,
    hoverFrame,
    handlers,
  });

  return {
    container,
    selectionFrame,
    hoverFrame,
    lod: { detail: detailContainer, macroBlock },
  };
}

export { buildSectionPillNode };
export type { BuildSectionPillOptions, BuildSectionPillResult };
