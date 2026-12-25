import Fuse from 'fuse.js';
import type { FuseResult, FuseResultMatch, IFuseOptions } from 'fuse.js';

import { getSectionStats, getTopicStats } from './get-roadmap-stats.ts';
import type {
  LinkedNoteGroup,
  ParsedBullet,
  RoadmapSection,
  RoadmapTopic,
  SectionPriority,
  SideQuest,
  VaultRoadmapData,
} from './roadmap-types.ts';

type SearchNodeKind = 'topic' | 'section' | 'quest';

interface SearchMatchHint {
  kind: 'item' | 'note';
  text: string;
}

interface RoadmapSearchEntry {
  id: string;
  kind: SearchNodeKind;
  label: string;
  parentLabel: string;
  topicId?: string;
  serial: string;
  itemTexts: string[];
  noteNames: string[];
  needsReview: boolean;
  priority: SectionPriority | null;
  done: number;
  total: number;
  isStub: boolean;
  isCompletedQuest: boolean;
  progressText: string;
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
  limit?: number;
}

const DEFAULT_SEARCH_LIMIT = 24;

const FUSE_SEARCH_OPTIONS: IFuseOptions<RoadmapSearchEntry> = {
  includeMatches: true,
  includeScore: true,
  ignoreLocation: true,
  useTokenSearch: true,
  tokenMatch: 'all',
  threshold: 0.36,
  minMatchCharLength: 1,
  keys: [
    { name: 'label', weight: 3.0 },
    { name: 'parentLabel', weight: 1.5 },
    { name: 'noteNames', weight: 1.2 },
    { name: 'itemTexts', weight: 1.0 },
    { name: 'serial', weight: 0.5 },
  ],
};

/**
 * Builds a reusable Fuse.js fuzzy-search index over visible domains, sections,
 * side quests, checklist item titles, and linked note metadata already in memory.
 */
function createRoadmapSearchIndex(data: VaultRoadmapData): RoadmapSearchIndex {
  const entries = buildSearchEntries(data);
  const defaultEntries = buildDefaultEntries(entries);
  const fuse = new Fuse(entries, FUSE_SEARCH_OPTIONS);

  return { entries, defaultEntries, fuse };
}

function searchRoadmapNodes(
  index: RoadmapSearchIndex,
  { query, limit = DEFAULT_SEARCH_LIMIT }: SearchRoadmapOptions,
): RoadmapSearchResult[] {
  const trimmed = query.trim();
  if (!trimmed) {
    return index.defaultEntries.slice(0, limit).map(entry => ({
      entry,
      matchHint: null,
    }));
  }

  return index.fuse
    .search(trimmed, { limit })
    .map(result => toSearchResult(result));
}

function buildSearchEntries(data: VaultRoadmapData): RoadmapSearchEntry[] {
  const entries: RoadmapSearchEntry[] = [];

  for (const topic of data.topics) {
    entries.push(buildTopicEntry(topic));

    for (const section of topic.sections) {
      entries.push(buildSectionEntry(topic, section));
    }
  }

  for (const quest of data.sideQuests) {
    entries.push(buildQuestEntry(quest));
  }

  return entries;
}

function buildDefaultEntries(entries: RoadmapSearchEntry[]): RoadmapSearchEntry[] {
  const topics = entries
    .filter(entry => entry.kind === 'topic')
    .toSorted(compareEntriesByLabel);
  const quests = entries
    .filter(entry => entry.kind === 'quest')
    .toSorted(compareEntriesByLabel);

  return [...topics, ...quests];
}

function buildTopicEntry(topic: RoadmapTopic): RoadmapSearchEntry {
  const stats = getTopicStats(topic);
  const isStub = !topic.hasRoadmapFile || stats.totalItems === 0;
  const noteNames = (topic.unlinkedReviewNotes ?? []).map(note => note.name);

  return {
    id: topic.id,
    kind: 'topic',
    label: topic.label,
    parentLabel: '',
    serial: topic.serial,
    itemTexts: [],
    noteNames,
    needsReview: stats.reviewCount > 0,
    priority: null,
    done: stats.totalDone,
    total: stats.totalItems,
    isStub,
    isCompletedQuest: false,
    progressText: isStub ? 'STUB' : `${stats.totalDone}/${stats.totalItems}`,
  };
}

function buildSectionEntry(
  topic: RoadmapTopic,
  section: RoadmapSection,
): RoadmapSearchEntry {
  const stats = getSectionStats(section);

  return {
    id: section.id,
    kind: 'section',
    label: section.label,
    parentLabel: topic.label,
    topicId: topic.id,
    serial: topic.serial,
    itemTexts: collectItemTexts(section.items),
    noteNames: collectNoteSearchTerms(section.linkedNotes),
    needsReview: section.needsReview,
    priority: section.priority,
    done: stats.done,
    total: stats.total,
    isStub: stats.isEmpty,
    isCompletedQuest: false,
    progressText: stats.isEmpty ? 'STUB' : `${stats.done}/${stats.total}`,
  };
}

function buildQuestEntry(quest: SideQuest): RoadmapSearchEntry {
  const isCompleted = quest.lifecycle === 'completed';
  const progressText = isCompleted
    ? 'DONE'
    : quest.hasChecklist
      ? `${quest.done}/${quest.total}`
      : `${quest.linkedNotes.length} NOTES`;

  return {
    id: quest.id,
    kind: 'quest',
    label: quest.label,
    parentLabel: 'Side Quests',
    serial: quest.serial,
    itemTexts: collectItemTexts(quest.items),
    noteNames: collectNoteSearchTerms(quest.linkedNotes),
    needsReview: quest.needsReview,
    priority: null,
    done: quest.done,
    total: quest.total,
    isStub: !quest.hasChecklist && quest.linkedNotes.length === 0,
    isCompletedQuest: isCompleted,
    progressText,
  };
}

function collectItemTexts(items: ParsedBullet[]): string[] {
  const seen = new Set<string>();
  const texts: string[] = [];

  for (const item of items) {
    const text = [item.partTag, item.title].filter(Boolean).join(' ').trim();
    if (!text || seen.has(text)) continue;

    seen.add(text);
    texts.push(text);
  }

  return texts;
}

function collectNoteSearchTerms(linkedNotes: LinkedNoteGroup[]): string[] {
  const seen = new Set<string>();
  const terms: string[] = [];

  function addTerm(raw: string | undefined) {
    const trimmed = raw?.trim();
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    terms.push(trimmed);
  }

  for (const note of linkedNotes) {
    addTerm(note.noteName);
    for (const ref of note.references) {
      addTerm(ref.alias);
      addTerm(ref.heading);
    }
  }

  return terms;
}

function toSearchResult(result: FuseResult<RoadmapSearchEntry>): RoadmapSearchResult {
  return {
    entry: result.item,
    matchHint: extractMatchHint(result.matches),
  };
}

function extractMatchHint(
  matches: ReadonlyArray<FuseResultMatch> | undefined,
): SearchMatchHint | null {
  if (!matches || matches.length === 0) return null;

  const hasTitleMatch = matches.some(match => match.key === 'label');
  if (hasTitleMatch) return null;

  const noteMatch = matches.find(match => match.key === 'noteNames' && match.value);
  if (noteMatch?.value) {
    return { kind: 'note', text: noteMatch.value };
  }

  const itemMatch = matches.find(match => match.key === 'itemTexts' && match.value);
  if (itemMatch?.value) {
    return { kind: 'item', text: itemMatch.value };
  }

  return null;
}

function compareEntriesByLabel(a: RoadmapSearchEntry, b: RoadmapSearchEntry): number {
  return a.label.localeCompare(b.label, undefined, {
    numeric: true,
    sensitivity: 'base',
  });
}

export { createRoadmapSearchIndex, searchRoadmapNodes };
export type {
  RoadmapSearchEntry,
  RoadmapSearchIndex,
  RoadmapSearchResult,
  SearchMatchHint,
  SearchNodeKind,
  SearchRoadmapOptions,
};
