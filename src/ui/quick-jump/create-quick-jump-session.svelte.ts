import type { VaultRoadmapData } from '../../model/roadmap-types.ts';
import {
  countSearchFilterMatches,
  createRoadmapSearchIndex,
  searchRoadmapNodes,
} from '../../model/search-roadmap-nodes.ts';
import type {
  RoadmapSearchResult,
  SearchFilterKind,
  SearchFilterTag,
} from '../../model/search-roadmap-nodes.ts';

import {
  EMPTY_SEARCH_FILTERS,
  buildQuickJumpFilterTabs,
  formatQuickJumpFooterSummary,
  getActiveFilterTotal,
  getNextFilterSelection,
  toggleSearchFilter,
} from './quick-jump-view-model.ts';
import type { QuickJumpFilterTab } from './quick-jump-view-model.ts';

interface QuickJumpSessionOptions {
  getData: () => VaultRoadmapData;
  onSelect: (result: RoadmapSearchResult, openMatchedNote: boolean) => void;
  onScrollActiveRow: () => void;
}

class QuickJumpSession {
  query = $state('');
  activeFilters = $state.raw<ReadonlySet<SearchFilterTag>>(EMPTY_SEARCH_FILTERS);
  activeIndex = $state(0);
  isKeyboardNav = false;

  private getData: () => VaultRoadmapData;
  private onSelect: (result: RoadmapSearchResult, openMatchedNote: boolean) => void;
  private onScrollActiveRow: () => void;

  constructor({ getData, onSelect, onScrollActiveRow }: QuickJumpSessionOptions) {
    this.getData = getData;
    this.onSelect = onSelect;
    this.onScrollActiveRow = onScrollActiveRow;
  }

  readonly data = $derived.by(() => this.getData());
  readonly searchIndex = $derived(createRoadmapSearchIndex(this.data));
  readonly trimmedQuery = $derived(this.query.trim());
  readonly tabCounts = $derived(
    countSearchFilterMatches(this.searchIndex, this.query, this.activeFilters),
  );
  readonly filterTabs = $derived<QuickJumpFilterTab[]>(
    buildQuickJumpFilterTabs({
      tabCounts: this.tabCounts,
      hasQuery: this.trimmedQuery.length > 0,
      hasQuests: this.data.sideQuests.length > 0,
      hasReviews: this.searchIndex.entries.some(entry => entry.needsReview),
    }),
  );
  readonly results = $derived(
    searchRoadmapNodes(this.searchIndex, { query: this.query, filters: this.activeFilters }),
  );
  readonly safeActiveIndex = $derived(
    this.results.length === 0 ? 0 : Math.min(this.activeIndex, this.results.length - 1),
  );
  readonly activeResult = $derived(this.results[this.safeActiveIndex] ?? null);
  readonly activeOptionId = $derived(
    this.activeResult ? `cr-jump-opt-${this.safeActiveIndex}` : undefined,
  );
  readonly canOpenMatchedNote = $derived(this.activeResult?.matchHint?.kind === 'note');
  readonly showGroupHeaders = $derived(!this.trimmedQuery && this.activeFilters.size === 0);
  readonly firstQuestIndex = $derived(
    this.showGroupHeaders ? this.results.findIndex(r => r.entry.kind === 'quest') : -1,
  );
  readonly activeQuestCount = $derived(
    this.data.sideQuests.filter(quest => quest.lifecycle !== 'completed').length,
  );
  readonly activeTabTotal = $derived(getActiveFilterTotal(this.tabCounts, this.activeFilters));
  readonly footerSummary = $derived(
    formatQuickJumpFooterSummary({
      trimmedQuery: this.trimmedQuery,
      hasActiveFilters: this.activeFilters.size > 0,
      resultCount: this.results.length,
      activeTabTotal: this.activeTabTotal,
      topicCount: this.data.topics.length,
      questCount: this.activeQuestCount,
    }),
  );

  resetIndex(): void {
    this.activeIndex = 0;
  }

  clearQuery(): void {
    this.query = '';
    this.activeIndex = 0;
  }

  toggleFilter(target: SearchFilterKind): void {
    this.activeFilters = toggleSearchFilter(this.activeFilters, target);
    this.activeIndex = 0;
  }

  handleMouseMove(): void {
    this.isKeyboardNav = false;
  }

  hoverRow(idx: number): void {
    if (!this.isKeyboardNav) this.activeIndex = idx;
  }

  handleKeydown(event: KeyboardEvent): void {
    if (event.key === 'Tab' && this.filterTabs.length > 1) {
      event.preventDefault();
      this.activeFilters = getNextFilterSelection(
        this.filterTabs,
        this.activeFilters,
        event.shiftKey ? -1 : 1,
      );
      this.activeIndex = 0;
      return;
    }

    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && this.results.length > 0) {
      event.preventDefault();
      this.isKeyboardNav = true;
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      this.activeIndex = (this.safeActiveIndex + delta + this.results.length) % this.results.length;
      this.onScrollActiveRow();
      return;
    }

    if (event.key === 'Enter' && this.activeResult) {
      event.preventDefault();
      event.stopPropagation();
      const openNote =
        this.activeResult.matchHint?.kind === 'note' && (event.metaKey || event.ctrlKey);
      this.onSelect(this.activeResult, openNote);
    }
  }
}

function createQuickJumpSession(options: QuickJumpSessionOptions): QuickJumpSession {
  return new QuickJumpSession(options);
}

export { createQuickJumpSession };
export type { QuickJumpSession, QuickJumpSessionOptions };
