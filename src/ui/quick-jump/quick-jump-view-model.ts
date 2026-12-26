import { splitHighlightedText } from '../../format/highlight-search-text.ts';
import type {
  RoadmapSearchEntry,
  SearchFilterKind,
} from '../../model/search-roadmap-nodes.ts';
import type { GraphTheme } from '../../theme/theme-types.ts';

interface QuickJumpFilterTab {
  id: SearchFilterKind;
  label: string;
  count: number;
}

interface KeyedHighlightSegment {
  key: string;
  text: string;
  isMatch: boolean;
}

interface BuildFilterTabsOptions {
  tabCounts: Record<SearchFilterKind, number>;
  hasQuery: boolean;
  hasQuests: boolean;
  hasReviews: boolean;
}

interface FormatFooterSummaryOptions {
  trimmedQuery: string;
  activeFilter: SearchFilterKind;
  resultCount: number;
  activeTabTotal: number;
  topicCount: number;
  questCount: number;
}

function buildQuickJumpFilterTabs({
  tabCounts,
  hasQuery,
  hasQuests,
  hasReviews,
}: BuildFilterTabsOptions): QuickJumpFilterTab[] {
  const tabs: QuickJumpFilterTab[] = [
    { id: 'all', label: hasQuery ? 'All' : 'Overview', count: tabCounts.all },
    { id: 'topic', label: 'Domains', count: tabCounts.topic },
    { id: 'section', label: 'Sections', count: tabCounts.section },
  ];
  if (hasQuests) tabs.push({ id: 'quest', label: 'Quests', count: tabCounts.quest });
  if (hasReviews) tabs.push({ id: 'review', label: 'Review', count: tabCounts.review });

  return tabs;
}

function formatQuickJumpFooterSummary({
  trimmedQuery,
  activeFilter,
  resultCount,
  activeTabTotal,
  topicCount,
  questCount,
}: FormatFooterSummaryOptions): string {
  const isOverview = !trimmedQuery && activeFilter === 'all';
  if (activeTabTotal > resultCount) {
    return isOverview
      ? `SHOWING ${resultCount} OF ${activeTabTotal}`
      : `SHOWING ${resultCount} OF ${activeTabTotal} MATCHES`;
  }
  if (isOverview) {
    return questCount > 0
      ? `${topicCount} DOMAINS · ${questCount} QUESTS`
      : `${topicCount} DOMAINS`;
  }

  return `${resultCount} ${resultCount === 1 ? 'MATCH' : 'MATCHES'}`;
}

function buildHighlightedSegments(text: string, query: string): KeyedHighlightSegment[] {
  let offset = 0;

  return splitHighlightedText(text, query).map(segment => {
    const key = `${offset}:${segment.isMatch ? 'm' : 't'}`;
    offset += segment.text.length;

    return { key, text: segment.text, isMatch: segment.isMatch };
  });
}

function getNextFilterTab(
  tabs: QuickJumpFilterTab[],
  activeFilter: SearchFilterKind,
  delta: 1 | -1,
): SearchFilterKind {
  if (tabs.length <= 1) return activeFilter;
  const idx = tabs.findIndex(tab => tab.id === activeFilter);
  const safeIdx = idx >= 0 ? idx : 0;

  return tabs[(safeIdx + delta + tabs.length) % tabs.length].id;
}

function getSearchEntryProgressColor(entry: RoadmapSearchEntry, theme: GraphTheme): string {
  if (entry.kind === 'quest') {
    const { quest } = theme.palette;
    if (entry.needsReview) return quest.reviewAccent;
    if (entry.isCompletedQuest) return quest.completedAccent;
    return quest.activeAccent;
  }

  return theme.palette.getStatusTheme({
    done: entry.done,
    total: entry.total,
    needsReview: entry.needsReview,
    isNice: entry.priority === 'nice_to_have',
    isTopicHub: entry.kind === 'topic',
  }).art;
}

export {
  buildHighlightedSegments,
  buildQuickJumpFilterTabs,
  formatQuickJumpFooterSummary,
  getNextFilterTab,
  getSearchEntryProgressColor,
};
export type { KeyedHighlightSegment, QuickJumpFilterTab };
