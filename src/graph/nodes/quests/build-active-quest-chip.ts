import { Container, Graphics } from 'pixi.js';

import type { SideQuest } from '../../../model/roadmap-types.ts';
import type { GraphTheme } from '../../../theme/theme-types.ts';
import { createCrispText } from '../../draw/create-text-elements.ts';
import { parseHexColor, parseSvgPathVertices } from '../../draw/parse-graph-geometry.ts';

interface BuildActiveQuestTopChipOptions {
  quest: SideQuest;
  accentHex: string;
  theme: GraphTheme;
  pulsingTargets: Container[];
}

function buildActiveQuestTopChip({
  quest,
  accentHex,
  theme,
  pulsingTargets,
}: BuildActiveQuestTopChipOptions): Container {
  const { quest: colors } = theme.palette;
  const accentColor = parseHexColor(accentHex);
  const bgColor = parseHexColor(colors.labelBg);

  if (quest.lifecycle === 'new') {
    const verts = parseSvgPathVertices(
      theme.shapes.questBadgeChip({ width: 54, height: 17, cut: 4 }),
    );
    const frame = new Graphics({ eventMode: 'none' })
      .poly(verts, true)
      .fill({ color: bgColor })
      .stroke({ color: accentColor, width: 1.1 });
    const beacon = new Graphics({ eventMode: 'none' })
      .circle(-15, 0, 3)
      .fill({ color: accentColor });
    pulsingTargets.push(beacon);

    const text = createCrispText({
      text: theme.labels.newQuestTag,
      style: {
        fontFamily: theme.fonts.mono,
        fontSize: 8.6,
        fontWeight: '700',
        fill: accentHex,
        letterSpacing: 0.5,
      },
      anchorX: 0.5,
      anchorY: 0.5,
      x: 5,
    });

    return new Container({
      y: -48,
      eventMode: 'none',
      interactiveChildren: false,
      children: [frame, beacon, text],
    });
  }

  const barW = 46;
  const fillW = Math.max(0, Math.round(barW * quest.pct));
  const verts = parseSvgPathVertices(
    theme.shapes.questBadgeChip({ width: 62, height: 22, cut: 4 }),
  );
  const g = new Graphics({ eventMode: 'none' })
    .poly(verts, true)
    .fill({ color: bgColor })
    .stroke({ color: accentColor, width: 1.1 })
    .roundRect(-barW / 2, 4, barW, 3.5, 1.5)
    .fill({ color: parseHexColor(colors.barTrack) });

  if (fillW > 0) g.roundRect(-barW / 2, 4, fillW, 3.5, 1.5).fill({ color: accentColor });

  const countText = createCrispText({
    text: `${quest.done}/${quest.total}`,
    style: { fontFamily: theme.fonts.mono, fontSize: 9.5, fontWeight: '800', fill: accentHex },
    anchorX: 0.5,
    anchorY: 0.5,
    y: -3.5,
  });

  return new Container({
    y: -50,
    eventMode: 'none',
    interactiveChildren: false,
    children: [g, countText],
  });
}

export { buildActiveQuestTopChip };
export type { BuildActiveQuestTopChipOptions };
