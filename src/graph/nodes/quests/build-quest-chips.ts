import { Container, Graphics } from 'pixi.js';

import type { SideQuest } from '../../../model/roadmap-types.ts';
import type { GraphTheme } from '../../../theme/theme-types.ts';
import { buildBadgeChip, createCrispText } from '../../draw/create-text-elements.ts';
import { parseHexColor, parseSvgPathVertices } from '../../draw/parse-graph-geometry.ts';

interface BuildQuestLabelPillOptions {
  quest: SideQuest;
  accentHex: string;
  bgHex: string;
  borderHex: string;
  borderAlpha: number;
  theme: GraphTheme;
}

interface BuildQuestReviewBadgeOptions {
  x: number;
  y: number;
  theme: GraphTheme;
}

const MAX_QUEST_PILL_CHARS = 30;

function buildQuestLabelPill({
  quest,
  accentHex,
  bgHex,
  borderHex,
  borderAlpha,
  theme,
}: BuildQuestLabelPillOptions): Container {
  const { quest: colors } = theme.palette;
  const displayLabel =
    quest.label.length <= MAX_QUEST_PILL_CHARS
      ? quest.label
      : `${quest.label.slice(0, MAX_QUEST_PILL_CHARS - 1).trimEnd()}…`;
  const pillW = Math.max(132, Math.round(displayLabel.length * 6.8 + 26));
  const verts = parseSvgPathVertices(
    theme.shapes.questBadgeChip({ width: pillW, height: 22, cut: 5 }),
  );

  const g = new Graphics({ eventMode: 'none' })
    .poly(verts, true)
    .fill({ color: parseHexColor(bgHex), alpha: 0.96 })
    .stroke({ color: parseHexColor(borderHex), width: 1.15, alpha: borderAlpha })
    .roundRect(-pillW / 2 + 2, -7, 3, 14, 1)
    .fill({ color: parseHexColor(accentHex) });

  const label = createCrispText({
    text: displayLabel,
    style: {
      fontFamily: theme.fonts.body,
      fontSize: 11.2,
      fontWeight: '600',
      fill: quest.needsReview ? colors.labelReviewText : colors.labelText,
    },
    anchorX: 0.5,
    anchorY: 0.5,
    x: 2,
  });

  return new Container({
    y: 52,
    eventMode: 'none',
    interactiveChildren: false,
    children: [g, label],
  });
}

function buildQuestReviewBadge({ x, y, theme }: BuildQuestReviewBadgeOptions): Container {
  const { hub } = theme.palette;
  return buildBadgeChip({
    x,
    y,
    width: 48,
    height: 17,
    bg: hub.revBadgeBg,
    stroke: hub.revBadgeStroke,
    strokeAlpha: 0.78,
    textColor: hub.revBadgeText,
    label: theme.labels.reviewTag,
    fontFamily: theme.fonts.mono,
    fontSize: 8.5,
  });
}

export { buildQuestLabelPill, buildQuestReviewBadge };
export type { BuildQuestLabelPillOptions, BuildQuestReviewBadgeOptions };
