import type {
  OverallStats,
  ReviewNoteEntry,
  ReviewNoteReference,
  RoadmapSection,
  RoadmapTopic,
  SectionStats,
  SideQuest,
  TopicStats,
  VaultRoadmapData,
} from './roadmap-types.ts';

function getSectionStats(section: RoadmapSection): SectionStats {
  const total = section.items.length;
  const done = section.items.filter(item => item.done).length;

  return {
    total,
    done,
    pct: total > 0 ? done / total : 0,
    isEmpty: total === 0,
  };
}

function getTopicStats(topic: RoadmapTopic): TopicStats {
  let reqDone = 0;
  let reqTotal = 0;
  let niceDone = 0;
  let niceTotal = 0;
  let totalDone = 0;
  let totalItems = 0;

  for (const section of topic.sections) {
    const stats = getSectionStats(section);
    totalDone += stats.done;
    totalItems += stats.total;

    if (section.priority === 'required') {
      reqDone += stats.done;
      reqTotal += stats.total;
    } else {
      niceDone += stats.done;
      niceTotal += stats.total;
    }
  }

  const reviewCount = collectTopicReviewNotes(topic).length;

  return {
    reqDone,
    reqTotal,
    reqPct: reqTotal > 0 ? reqDone / reqTotal : 0,
    niceDone,
    niceTotal,
    nicePct: niceTotal > 0 ? niceDone / niceTotal : 0,
    totalDone,
    totalItems,
    totalPct: totalItems > 0 ? totalDone / totalItems : 0,
    reviewCount,
  };
}

function getOverallStats(data: VaultRoadmapData): OverallStats {
  let reqDone = 0;
  let reqTotal = 0;
  let niceDone = 0;
  let niceTotal = 0;

  for (const topic of data.topics) {
    const topicStats = getTopicStats(topic);
    reqDone += topicStats.reqDone;
    reqTotal += topicStats.reqTotal;
    niceDone += topicStats.niceDone;
    niceTotal += topicStats.niceTotal;
  }

  const reviewCount = collectReviewNotes(data).length;
  const activeQuests = data.sideQuests.filter(quest => quest.lifecycle !== 'completed').length;
  const doneQuests = data.sideQuests.filter(quest => quest.lifecycle === 'completed').length;

  return {
    reqDone,
    reqTotal,
    reqPct: reqTotal > 0 ? reqDone / reqTotal : 0,
    niceDone,
    niceTotal,
    nicePct: niceTotal > 0 ? niceDone / niceTotal : 0,
    reviewCount,
    activeQuests,
    doneQuests,
  };
}

/**
 * Collects unique `(RR)` / `(Review)` notes across all visible topics and side quests,
 * deduplicated by normalized vault path so multiple references to the same note count once.
 */
function collectReviewNotes(data: VaultRoadmapData): ReviewNoteEntry[] {
  const byKey = new Map<string, ReviewNoteEntry>();

  for (const topic of data.topics) {
    appendTopicReviewNotes(topic, byKey);
  }

  for (const quest of data.sideQuests) {
    appendQuestReviewNotes(quest, byKey);
  }

  return sortReviewNoteEntries(Array.from(byKey.values()));
}

function collectTopicReviewNotes(topic: RoadmapTopic): ReviewNoteEntry[] {
  const byKey = new Map<string, ReviewNoteEntry>();
  appendTopicReviewNotes(topic, byKey);

  return sortReviewNoteEntries(Array.from(byKey.values()));
}

function appendTopicReviewNotes(
  topic: RoadmapTopic,
  byKey: Map<string, ReviewNoteEntry>,
): void {
  for (const section of topic.sections) {
    const reviewLinkedNotes = section.linkedNotes.filter(note => note.needsReview);
    const ref: ReviewNoteReference = {
      kind: 'section',
      targetId: section.id,
      topicId: topic.id,
      label: topic.label,
      sublabel: section.label,
    };

    if (reviewLinkedNotes.length > 0) {
      for (const note of reviewLinkedNotes) {
        const key = normalizeReviewNoteKey(note.resolvedPath ?? note.notePath);
        upsertReviewEntry(byKey, {
          key,
          noteName: extractDisplayNoteName(note.resolvedPath, note.noteName),
          notePath: note.notePath,
          resolvedPath: note.resolvedPath,
          sourcePath: section.sourcePath,
          reference: ref,
        });
      }
      continue;
    }

    if (section.needsReview) {
      const headingTarget = section.rawHeading
        ? `${section.sourcePath}#${section.rawHeading}`
        : section.sourcePath;
      upsertReviewEntry(byKey, {
        key: `heading:${section.id}`,
        noteName: `${topic.label} · ${section.label}`,
        notePath: headingTarget,
        sourcePath: section.sourcePath,
        isHeadingOnly: true,
        reference: ref,
      });
    }
  }

  for (const unlinked of topic.unlinkedReviewNotes ?? []) {
    const key = normalizeReviewNoteKey(unlinked.path);
    upsertReviewEntry(byKey, {
      key,
      noteName: unlinked.name,
      notePath: unlinked.path,
      resolvedPath: unlinked.path,
      sourcePath: topic.sourcePath ?? unlinked.path,
      reference: {
        kind: 'topic',
        targetId: topic.id,
        topicId: topic.id,
        label: topic.label,
        sublabel: 'Unlinked folder note',
      },
    });
  }
}

function appendQuestReviewNotes(
  quest: SideQuest,
  byKey: Map<string, ReviewNoteEntry>,
): void {
  const reviewLinkedNotes = quest.linkedNotes.filter(note => note.needsReview);
  const ref: ReviewNoteReference = {
    kind: 'quest',
    targetId: quest.id,
    label: quest.label,
    sublabel: 'Side Quest',
  };

  if (reviewLinkedNotes.length > 0) {
    for (const note of reviewLinkedNotes) {
      const key = normalizeReviewNoteKey(note.resolvedPath ?? note.notePath);
      upsertReviewEntry(byKey, {
        key,
        noteName: extractDisplayNoteName(note.resolvedPath, note.noteName),
        notePath: note.notePath,
        resolvedPath: note.resolvedPath,
        sourcePath: quest.sourcePath,
        reference: ref,
      });
    }
    return;
  }

  if (quest.needsReview) {
    upsertReviewEntry(byKey, {
      key: `quest:${quest.id}`,
      noteName: quest.label,
      notePath: quest.sourcePath,
      resolvedPath: quest.sourcePath || undefined,
      sourcePath: quest.sourcePath,
      isHeadingOnly: true,
      reference: ref,
    });
  }
}

function upsertReviewEntry(
  byKey: Map<string, ReviewNoteEntry>,
  {
    key,
    noteName,
    notePath,
    resolvedPath,
    sourcePath,
    isHeadingOnly,
    reference,
  }: {
    key: string;
    noteName: string;
    notePath: string;
    resolvedPath?: string;
    sourcePath: string;
    isHeadingOnly?: boolean;
    reference: ReviewNoteReference;
  },
): void {
  const existing = byKey.get(key);
  if (!existing) {
    byKey.set(key, {
      key,
      noteName,
      notePath,
      resolvedPath,
      sourcePath,
      isHeadingOnly,
      references: [reference],
    });
    return;
  }

  if (!existing.resolvedPath && resolvedPath) {
    existing.resolvedPath = resolvedPath;
    existing.noteName = noteName;
  }

  const alreadyHasRef = existing.references.some(
    ref => ref.kind === reference.kind && ref.targetId === reference.targetId,
  );
  if (!alreadyHasRef) {
    existing.references.push(reference);
  }
}

function normalizeReviewNoteKey(rawPath: string): string {
  return rawPath
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .replace(/\.md$/i, '')
    .toLowerCase();
}

function extractDisplayNoteName(resolvedPath: string | undefined, fallback: string): string {
  if (!resolvedPath) return fallback;
  const filename = resolvedPath.includes('/')
    ? resolvedPath.slice(resolvedPath.lastIndexOf('/') + 1)
    : resolvedPath;

  return filename.replace(/\.md$/i, '') || fallback;
}

function sortReviewNoteEntries(entries: ReviewNoteEntry[]): ReviewNoteEntry[] {
  return entries.toSorted((a, b) => {
    const aHeading = a.isHeadingOnly ? 1 : 0;
    const bHeading = b.isHeadingOnly ? 1 : 0;
    if (aHeading !== bHeading) return aHeading - bHeading;

    return a.noteName.localeCompare(b.noteName, undefined, {
      numeric: true,
      sensitivity: 'base',
    });
  });
}

export {
  collectReviewNotes,
  collectTopicReviewNotes,
  getOverallStats,
  getSectionStats,
  getTopicStats,
};
