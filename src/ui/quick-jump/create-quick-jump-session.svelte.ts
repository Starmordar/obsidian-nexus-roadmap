import type { VaultRoadmapData } from '../../model/roadmap-types.ts';
import {
  countSearchFilterMatches,
  createRoadmapSearchIndex,
  searchRoadmapNodes,
} from '../../model/search-roadmap-nodes.ts';
import type {
  RoadmapSearchResult,
  SearchFilterKind,
} from '../../model/search-roadmap-nodes.ts';

import {
  buildQuickJumpFilterTabs,
  formatQuickJumpFooterSummary,
  getNextFilterTab,
} from './quick-jump-view-model.ts';
import type { QuickJumpFilterTab } from './quick-jump-view-model.ts';

interface QuickJumpSessionOptions {
  getData: () => VaultRoadmapData;
  onSelect: (result: RoadmapSearchResult, openMatchedNote: boolean) => void;
  onScrollActiveRow: () => void;
}

class QuickJumpSession {
  query = $state('');
  activeFilter = $state<SearchFilterKind>('all');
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
  readonly tabCounts = $derived(countSearchFilterMatches(this.searchIndex, this.query));
  readonly filterTabs = $derived<QuickJumpFilterTab[]>(
    buildQuickJumpFilterTabs({
      tabCounts: this.tabCounts,
      hasQuery: this.trimmedQuery.length > 0,
      hasQuests: this.data.sideQuests.length > 0,
      hasReviews: this.searchIndex.entries.some(entry => entry.needsReview),
    }),
  );
  readonly results = $derived(
    searchRoadmapNodes(this.searchIndex, { query: this.query, filter: this.activeFilter }),
  );
  readonly safeActiveIndex = $derived(
    this.results.length === 0 ? 0 : Math.min(this.activeIndex, this.results.length - 1),
  );
  readonly activeResult = $derived(this.results[this.safeActiveIndex] ?? null);
  readonly activeOptionId = $derived(
    this.activeResult ? `cr-jump-opt-${this.safeActiveIndex}` : undefined,
  );
  readonly canOpenMatchedNote = $derived(this.activeResult?.matchHint?.kind === 'note');
  readonly showGroupHeaders = $derived(!this.trimmedQuery && this.activeFilter === 'all');
  readonly firstQuestIndex = $derived(
    this.showGroupHeaders ? this.results.findIndex(r => r.entry.kind === 'quest') : -1,
  );
  readonly footerSummary = $derived(
    formatQuickJumpFooterSummary({
      trimmedQuery: this.trimmedQuery,
      activeFilter: this.activeFilter,
      resultCount: this.results.length,
      activeTabTotal: this.tabCounts[this.activeFilter],
      topicCount: this.data.topics.length,
      questCount: this.data.sideQuests.length,
    }),
  );

  resetIndex(): void {
    this.activeIndex = 0;
  }

  clearQuery(): void {
    this.query = '';
    this.activeIndex = 0;
  }

  selectFilter(next: SearchFilterKind): void {
    this.activeFilter = next;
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
      this.activeFilter = getNextFilterTab(
        this.filterTabs,
        this.activeFilter,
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
