import type { Container } from 'pixi.js';

import { PILL_H } from '../../../config/layout-config.ts';
import { wrapPillLines } from '../../../format/format-pill-label.ts';
import type { StatusTheme } from '../../../model/roadmap-types.ts';
import type { GraphTheme } from '../../../theme/theme-types.ts';
import { buildBadgeChip, createCrispText } from '../../draw/create-text-elements.ts';

interface AddSectionHeaderChipsOptions {
  container: Container;
  num: string | null;
  isNice: boolean;
  needsReview: boolean;
  contentLeft: number;
  statusTheme: StatusTheme;
  theme: GraphTheme;
  pulsingTargets: Container[];
}

interface AddPillTitleLinesOptions {
  container: Container;
  title: string;
  contentLeft: number;
  textFill: string;
  theme: GraphTheme;
}

function addSectionHeaderChips({
  container,
  num,
  isNice,
  needsReview,
  contentLeft,
  statusTheme,
  theme,
  pulsingTargets,
}: AddSectionHeaderChipsOptions): void {
  const { pill } = theme.palette;
  let cursorX = contentLeft;
  const chipCenterY = -PILL_H / 2 + 11.5;

  if (num) {
    container.addChild(
      buildBadgeChip({
        x: cursorX + 11,
        y: chipCenterY,
        width: 22,
        height: 13,
        bg: pill.numChipBg,
        stroke: statusTheme.border,
        strokeAlpha: 0.5,
        textColor: statusTheme.art,
        label: num,
        fontFamily: theme.fonts.mono,
        fontSize: 8.6,
      }),
    );
    cursorX += 26;
  }

  if (isNice) {
    container.addChild(
      buildBadgeChip({
        x: cursorX + 13,
        y: chipCenterY,
        width: 26,
        height: 13,
        bg: pill.optChipBg,
        stroke: pill.optChipBorder,
        textColor: pill.optChipText,
        label: theme.labels.optionalTag,
        fontFamily: theme.fonts.mono,
        fontSize: 8,
      }),
    );
    cursorX += 30;
  }

  if (needsReview) {
    const revChip = buildBadgeChip({
      x: cursorX + 20,
      y: chipCenterY,
      width: 40,
      height: 13,
      bg: pill.revBadgeBg,
      stroke: pill.revBadgeStroke,
      strokeAlpha: 0.78,
      textColor: pill.revBadgeText,
      label: theme.labels.reviewTag,
      fontFamily: theme.fonts.mono,
      fontSize: 7.8,
    });
    container.addChild(revChip);
    pulsingTargets.push(revChip);
  }
}

function addPillTitleLines({
  container,
  title,
  contentLeft,
  textFill,
  theme,
}: AddPillTitleLinesOptions): void {
  const lines = wrapPillLines(title, 28);
  const style = {
    fontFamily: theme.fonts.body,
    fontSize: lines.length === 1 ? 11.2 : 10.5,
    fontWeight: '600' as const,
    fill: textFill,
  };

  if (lines.length === 1) {
    container.addChild(
      createCrispText({ text: lines[0], style, anchorY: 0.5, x: contentLeft, y: 3 }),
    );
    return;
  }

  container.addChild(
    createCrispText({ text: lines[0], style, anchorY: 0.5, x: contentLeft, y: -2 }),
    createCrispText({ text: lines[1], style, anchorY: 0.5, x: contentLeft, y: 10.5 }),
  );
}

export { addPillTitleLines, addSectionHeaderChips };
export type { AddPillTitleLinesOptions, AddSectionHeaderChipsOptions };
