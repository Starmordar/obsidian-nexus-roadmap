import Fuse from 'fuse.js';
import type { FuseResultMatch, IFuseOptions } from 'fuse.js';

import {
  buildDefaultEntries,
  buildSearchEntries,
  compareEntriesByLabel,
} from './build-roadmap-search-entries.ts';
import type { RoadmapSearchEntry, SearchNodeKind } from './build-roadmap-search-entries.ts';
import type { VaultRoadmapData } from './roadmap-types.ts';

type SearchFilterKind = 'all' | SearchNodeKind | 'review';
type SearchFilterTag = SearchNodeKind | 'review';

interface SearchMatchHint {
  kind: 'item' | 'note';
  text: string;
}

interface RoadmapSearchResult {
  entry: RoadmapSearchEntry;
  matchHint: SearchMatchHint | null;
}

interface RoadmapSearchIndex {
  entries: RoadmapSearchEntry[];
  defaultEntries: RoadmapSearchEntry[];
  fuse: Fuse<RoadmapSearchEntry>;
}

interface SearchRoadmapOptions {
  query: string;
  filter?: SearchFilterKind;
  filters?: ReadonlySet<SearchFilterTag> | readonly SearchFilterTag[];
  limit?: number;
}

interface RankedCandidate {
  entry: RoadmapSearchEntry;
  matchHint: SearchMatchHint | null;
  tier: number;
  score: number;
}

const DEFAULT_SEARCH_LIMIT = 24;
const SHORT_TOKEN_MAX_LENGTH = 3;
const LEADING_INDEX_RE = /^\d+\.\s*/;
const WORD_CHAR_RE = /[a-z0-9]/i;
const EMPTY_FILTER_SET: ReadonlySet<SearchFilterTag> = new Set();

const KIND_PRIORITY: Record<SearchNodeKind, number> = {
  topic: 0,
  quest: 1,
  section: 2,
};

const FUSE_SEARCH_OPTIONS: IFuseOptions<RoadmapSearchEntry> = {
  includeMatches: true,
  includeScore: true,
  ignoreLocation: true,
  useTokenSearch: true,
  tokenMatch: 'all',
  threshold: 0.22,
  minMatchCharLength: 2,
  keys: [
    { name: 'label', weight: 3.0 },
    { name: 'parentLabel', weight: 1.5 },
    { name: 'noteNames', weight: 1.2 },
    { name: 'itemTexts', weight: 1.0 },
    { name: 'serial', weight: 0.5 },
  ],
};

/**
 * Builds a reusable search index over visible domains, sections, side quests,
 * checklist item titles, and linked note metadata already in memory.
 */
function createRoadmapSearchIndex(data: VaultRoadmapData): RoadmapSearchIndex {
  const entries = buildSearchEntries(data);
  const defaultEntries = buildDefaultEntries(entries);
  const fuse = new Fuse(entries, FUSE_SEARCH_OPTIONS);

  return { entries, defaultEntries, fuse };
}

/**
 * Searches roadmap nodes using exact substring matching for short queries (all tokens <= 3 chars)
 * to avoid noisy fuzzy false positives, and tightened Fuse.js fuzzy search for longer queries,
 * then re-ranks exact/prefix title matches first.
 */
function searchRoadmapNodes(
  index: RoadmapSearchIndex,
  { query, filter = 'all', filters, limit = DEFAULT_SEARCH_LIMIT }: SearchRoadmapOptions,
): RoadmapSearchResult[] {
  const activeFilters = normalizeActiveFilters(filter, filters);
  const trimmed = query.trim();
  if (!trimmed) {
    return listDefaultResults(index, activeFilters, limit);
  }

  const queryLower = trimmed.toLowerCase();
  const tokens = queryLower.split(/\s+/).filter(Boolean);
  const useStrictSubstring = tokens.every(token => token.length <= SHORT_TOKEN_MAX_LENGTH);

  const candidates = useStrictSubstring
    ? searchBySubstring(index.entries, queryLower, tokens, activeFilters)
    : searchByFuse(index.fuse, trimmed, queryLower, tokens, activeFilters);

  return candidates
    .toSorted(compareRankedCandidates)
    .slice(0, limit)
    .map(({ entry, matchHint }) => ({ entry, matchHint }));
}

/**
 * Computes faceted match counts across every Quick Jump filter chip for the given query
 * and active filter selection without running redundant searches per chip.
 */
function countSearchFilterMatches(
  index: RoadmapSearchIndex,
  query: string,
  activeFilters: ReadonlySet<SearchFilterTag> | readonly SearchFilterTag[] = EMPTY_FILTER_SET,
): Record<SearchFilterKind, number> {
  const filterSet = normalizeActiveFilters(undefined, activeFilters);
  const trimmed = query.trim();
  const matchedEntries = trimmed
    ? searchRoadmapNodes(index, {
        query: trimmed,
        limit: Number.MAX_SAFE_INTEGER,
      }).map(result => result.entry)
    : index.entries;

  const isReviewActive = filterSet.has('review');
  const hasKindFilter = hasAnyKindFilter(filterSet);

  const counts: Record<SearchFilterKind, number> = {
    all: trimmed ? matchedEntries.length : index.defaultEntries.length,
    topic: 0,
    section: 0,
    quest: 0,
    review: 0,
  };

  for (const entry of matchedEntries) {
    const isHiddenDoneQuest = !trimmed && entry.isCompletedQuest;
    const matchesKindChip =
      (!isReviewActive || entry.needsReview) && !(isHiddenDoneQuest && !isReviewActive);
    if (matchesKindChip) counts[entry.kind] += 1;

    const matchesReviewChip =
      entry.needsReview && (!hasKindFilter || filterSet.has(entry.kind));
    if (matchesReviewChip) counts.review += 1;
  }

  return counts;
}

function listDefaultResults(
  index: RoadmapSearchIndex,
  activeFilters: ReadonlySet<SearchFilterTag>,
  limit: number,
): RoadmapSearchResult[] {
  const includesReview = activeFilters.has('review');
  const source =
    activeFilters.size === 0
      ? index.defaultEntries
      : index.entries.filter(
          entry =>
            matchesActiveFilters(entry, activeFilters) &&
            !(entry.isCompletedQuest && !includesReview),
        );

  return source.slice(0, limit).map(entry => ({
    entry,
    matchHint: null,
  }));
}

function searchBySubstring(
  entries: RoadmapSearchEntry[],
  queryLower: string,
  tokens: string[],
  activeFilters: ReadonlySet<SearchFilterTag>,
): RankedCandidate[] {
  const candidates: RankedCandidate[] = [];

  for (const entry of entries) {
    if (!matchesActiveFilters(entry, activeFilters)) continue;
    if (!entryMatchesAllTokens(entry, tokens)) continue;

    const matchHint = findSubstringMatchHint(entry, tokens);
    const tier = computeMatchTier({ entry, queryLower, tokens, matchHint, hasLabelMatch: false });
    candidates.push({ entry, matchHint, tier, score: 0 });
  }

  return candidates;
}

function searchByFuse(
  fuse: Fuse<RoadmapSearchEntry>,
  query: string,
  queryLower: string,
  tokens: string[],
  activeFilters: ReadonlySet<SearchFilterTag>,
): RankedCandidate[] {
  const candidates: RankedCandidate[] = [];

  for (const result of fuse.search(query)) {
    const entry = result.item;
    if (!matchesActiveFilters(entry, activeFilters)) continue;

    const hasLabelMatch = Boolean(result.matches?.some(match => match.key === 'label'));
    const matchHint = extractFuseMatchHint(entry, result.matches, tokens);
    const tier = computeMatchTier({ entry, queryLower, tokens, matchHint, hasLabelMatch });
    candidates.push({ entry, matchHint, tier, score: result.score ?? 1 });
  }

  return candidates;
}

function normalizeActiveFilters(
  filter?: SearchFilterKind,
  filters?: ReadonlySet<SearchFilterTag> | readonly SearchFilterTag[],
): ReadonlySet<SearchFilterTag> {
  if (filters) {
    return filters instanceof Set ? filters : new Set(filters);
  }
  if (filter && filter !== 'all') {
    return new Set<SearchFilterTag>([filter]);
  }

  return EMPTY_FILTER_SET;
}

function hasAnyKindFilter(activeFilters: ReadonlySet<SearchFilterTag>): boolean {
  return (
    activeFilters.has('topic') || activeFilters.has('section') || activeFilters.has('quest')
  );
}

function matchesActiveFilters(
  entry: RoadmapSearchEntry,
  activeFilters: ReadonlySet<SearchFilterTag>,
): boolean {
  if (activeFilters.size === 0) return true;
  if (hasAnyKindFilter(activeFilters) && !activeFilters.has(entry.kind)) return false;
  if (activeFilters.has('review') && !entry.needsReview) return false;

  return true;
}

function entryMatchesAllTokens(entry: RoadmapSearchEntry, tokens: string[]): boolean {
  const labelLower = entry.label.toLowerCase();
  const parentLower = entry.parentLabel.toLowerCase();
  const serialLower = entry.serial.toLowerCase();

  return tokens.every(
    token =>
      labelLower.includes(token) ||
      parentLower.includes(token) ||
      serialLower.includes(token) ||
      entry.noteNames.some(note => note.toLowerCase().includes(token)) ||
      entry.itemTexts.some(item => item.toLowerCase().includes(token)),
  );
}

function findSubstringMatchHint(
  entry: RoadmapSearchEntry,
  tokens: string[],
): SearchMatchHint | null {
  const labelLower = entry.label.toLowerCase();
  if (tokens.every(token => hasWordBoundaryMatch(labelLower, token))) return null;

  const hasMidWordLabelMatch = tokens.every(token => labelLower.includes(token));
  const matchedNote = findBestTokenMatch(entry.noteNames, tokens, hasMidWordLabelMatch);
  if (matchedNote) return { kind: 'note', text: matchedNote };

  const matchedItem = findBestTokenMatch(entry.itemTexts, tokens, hasMidWordLabelMatch);
  if (matchedItem) return { kind: 'item', text: matchedItem };

  return null;
}

function findBestTokenMatch(
  values: string[],
  tokens: string[],
  wordBoundaryOnly: boolean,
): string | null {
  let substringFallback: string | null = null;
  for (const value of values) {
    const lower = value.toLowerCase();
    if (!tokens.some(token => lower.includes(token))) continue;
    if (tokens.every(token => hasWordBoundaryMatch(lower, token))) return value;
    if (!wordBoundaryOnly && !substringFallback) substringFallback = value;
  }

  return substringFallback;
}

function extractFuseMatchHint(
  entry: RoadmapSearchEntry,
  matches: readonly FuseResultMatch[] | undefined,
  tokens: string[],
): SearchMatchHint | null {
  if (!matches || matches.length === 0) return null;
  if (matches.some(match => match.key === 'label')) return null;

  const parentLower = entry.parentLabel.toLowerCase();
  const parentCoversAllTokens = tokens.every(token => parentLower.includes(token));

  const noteMatch = pickBestHintMatch(matches, 'noteNames', tokens, parentCoversAllTokens);
  if (noteMatch) return { kind: 'note', text: noteMatch };

  const itemMatch = pickBestHintMatch(matches, 'itemTexts', tokens, parentCoversAllTokens);
  if (itemMatch) return { kind: 'item', text: itemMatch };

  return null;
}

function pickBestHintMatch(
  matches: readonly FuseResultMatch[],
  key: 'noteNames' | 'itemTexts',
  tokens: string[],
  requireSubstring: boolean,
): string | null {
  const matchingValues = matches
    .filter(
      (match): match is FuseResultMatch & { value: string } =>
        match.key === key && Boolean(match.value),
    )
    .map(match => match.value);
  if (matchingValues.length === 0) return null;

  const direct = matchingValues.find(value => {
    const lower = value.toLowerCase();
    return tokens.some(token => lower.includes(token));
  });
  if (direct) return direct;

  return requireSubstring ? null : matchingValues[0];
}

function computeMatchTier({
  entry,
  queryLower,
  tokens,
  matchHint,
  hasLabelMatch,
}: {
  entry: RoadmapSearchEntry;
  queryLower: string;
  tokens: string[];
  matchHint: SearchMatchHint | null;
  hasLabelMatch: boolean;
}): number {
  const labelLower = entry.label.toLowerCase();
  const strippedLower = labelLower.replace(LEADING_INDEX_RE, '');
  const hasLabelWordMatch =
    hasWordBoundaryMatch(labelLower, queryLower) ||
    tokens.every(token => hasWordBoundaryMatch(labelLower, token));

  if (labelLower === queryLower || strippedLower === queryLower) return 0;
  if (labelLower.startsWith(queryLower) || strippedLower.startsWith(queryLower)) return 1;
  if (hasLabelWordMatch) return 2;

  const parentLower = entry.parentLabel.toLowerCase();
  const hasParentPrefix =
    Boolean(parentLower) && (parentLower === queryLower || parentLower.startsWith(queryLower));
  if (hasParentPrefix) return 3;

  const hintLower = matchHint?.text.toLowerCase() ?? '';
  const hasHintWordMatch =
    Boolean(hintLower) && tokens.every(token => hasWordBoundaryMatch(hintLower, token));
  if (matchHint?.kind === 'note' && hasHintWordMatch) return 4;
  if (matchHint?.kind === 'item' && hasHintWordMatch) return 5;

  const serialLower = entry.serial.toLowerCase();
  if (serialLower && tokens.every(token => hasWordBoundaryMatch(serialLower, token))) return 6;

  if (tokens.every(token => labelLower.includes(token)) || hasLabelMatch) return 7;
  if (matchHint?.kind === 'note') return 8;
  if (matchHint?.kind === 'item') return 9;

  return 10;
}

function hasWordBoundaryMatch(haystack: string, needle: string): boolean {
  let idx = haystack.indexOf(needle);
  while (idx !== -1) {
    const isStartBoundary = idx === 0 || !WORD_CHAR_RE.test(haystack[idx - 1]);
    if (isStartBoundary) return true;
    idx = haystack.indexOf(needle, idx + 1);
  }

  return false;
}

function compareRankedCandidates(a: RankedCandidate, b: RankedCandidate): number {
  if (a.tier !== b.tier) return a.tier - b.tier;
  if (a.tier <= 1 && a.entry.kind !== b.entry.kind) {
    return KIND_PRIORITY[a.entry.kind] - KIND_PRIORITY[b.entry.kind];
  }

  const scoreDiff = a.score - b.score;
  if (Math.abs(scoreDiff) > 0.001) return scoreDiff;

  if (a.entry.kind !== b.entry.kind) {
    return KIND_PRIORITY[a.entry.kind] - KIND_PRIORITY[b.entry.kind];
  }

  return compareEntriesByLabel(a.entry, b.entry);
}

export { countSearchFilterMatches, createRoadmapSearchIndex, searchRoadmapNodes };
export type {
  RoadmapSearchEntry,
  RoadmapSearchIndex,
  RoadmapSearchResult,
  SearchFilterKind,
  SearchFilterTag,
  SearchMatchHint,
  SearchNodeKind,
  SearchRoadmapOptions,
};
