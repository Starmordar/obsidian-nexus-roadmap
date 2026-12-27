import { splitHighlightedText } from '../../format/highlight-search-text.ts';
import type {
  RoadmapSearchEntry,
  SearchFilterKind,
  SearchFilterTag,
  SearchNodeKind,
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
  hasActiveFilters: boolean;
  resultCount: number;
  activeTabTotal: number;
  topicCount: number;
  questCount: number;
}

const NODE_KIND_FILTERS: readonly SearchNodeKind[] = ['topic', 'section', 'quest'];
const EMPTY_SEARCH_FILTERS: ReadonlySet<SearchFilterTag> = new Set();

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

function toggleSearchFilter(
  activeFilters: ReadonlySet<SearchFilterTag>,
  target: SearchFilterKind,
): ReadonlySet<SearchFilterTag> {
  if (target === 'all') return new Set();

  const next = new Set(activeFilters);
  if (next.has(target)) {
    next.delete(target);
  } else {
    next.add(target);
  }

  return next;
}

function getActiveFilterTotal(
  tabCounts: Record<SearchFilterKind, number>,
  activeFilters: ReadonlySet<SearchFilterTag>,
): number {
  if (activeFilters.size === 0) return tabCounts.all;

  const selectedKinds = NODE_KIND_FILTERS.filter(kind => activeFilters.has(kind));
  if (selectedKinds.length === 0) return tabCounts.review;

  return selectedKinds.reduce((sum, kind) => sum + tabCounts[kind], 0);
}

function formatQuickJumpFooterSummary({
  trimmedQuery,
  hasActiveFilters,
  resultCount,
  activeTabTotal,
  topicCount,
  questCount,
}: FormatFooterSummaryOptions): string {
  const isOverview = !trimmedQuery && !hasActiveFilters;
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

function getNextFilterSelection(
  tabs: QuickJumpFilterTab[],
  activeFilters: ReadonlySet<SearchFilterTag>,
  delta: 1 | -1,
): ReadonlySet<SearchFilterTag> {
  if (tabs.length <= 1) return activeFilters;
  if (activeFilters.size > 1) return new Set();

  const [onlyFilter] = activeFilters;
  const currentId: SearchFilterKind = activeFilters.size === 1 ? (onlyFilter ?? 'all') : 'all';
  const idx = tabs.findIndex(tab => tab.id === currentId);
  const safeIdx = idx >= 0 ? idx : 0;
  const nextId = tabs[(safeIdx + delta + tabs.length) % tabs.length].id;

  return nextId === 'all' ? new Set() : new Set([nextId]);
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
  EMPTY_SEARCH_FILTERS,
  buildHighlightedSegments,
  buildQuickJumpFilterTabs,
  formatQuickJumpFooterSummary,
  getActiveFilterTotal,
  getNextFilterSelection,
  getSearchEntryProgressColor,
  toggleSearchFilter,
};
export type { KeyedHighlightSegment, QuickJumpFilterTab };
