import type { StatusKey } from './vault-types.ts';

interface StatusTheme {
  key: StatusKey;
  border: string;
  fill: string;
  text: string;
  art: string;
  bar: string;
  trace: string;
  dashed: boolean;
}

interface TrunkRibbonProfile {
  offsets: number[];
  weights: number[];
  backingWidth: number;
}

interface SectionStats {
  total: number;
  done: number;
  pct: number;
  isEmpty: boolean;
}

interface TopicStats {
  reqDone: number;
  reqTotal: number;
  reqPct: number;
  niceDone: number;
  niceTotal: number;
  nicePct: number;
  totalDone: number;
  totalItems: number;
  totalPct: number;
  reviewCount: number;
}

interface OverallStats {
  reqDone: number;
  reqTotal: number;
  reqPct: number;
  niceDone: number;
  niceTotal: number;
  nicePct: number;
  reviewCount: number;
  activeQuests: number;
  doneQuests: number;
}

export type {
  OverallStats,
  SectionStats,
  StatusTheme,
  TopicStats,
  TrunkRibbonProfile,
};
