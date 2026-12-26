import type {
  LinkedNoteGroup,
  ReviewNoteEntry,
  ReviewNoteReference,
} from '../../../model/roadmap-types.ts';

interface ReviewReferenceRow {
  key: string;
  ref: ReviewNoteReference;
  text: string;
  marker: string;
}

interface ReviewEntryRow {
  entry: ReviewNoteEntry;
  referenceRows: ReviewReferenceRow[];
}

function mapReviewEntryRows(entries: ReviewNoteEntry[]): ReviewEntryRow[] {
  return entries.map(entry => ({
    entry,
    referenceRows: entry.references.map((ref, idx) => ({
      key: `${ref.kind}:${ref.targetId}:${idx}`,
      ref,
      text: ref.sublabel ? `${ref.label} · ${ref.sublabel}` : ref.label,
      marker: ref.kind === 'quest' ? '◆' : '→',
    })),
  }));
}

function toReviewLinkedNoteGroup(entry: ReviewNoteEntry): LinkedNoteGroup {
  const notePath = entry.resolvedPath ?? entry.notePath;

  return {
    notePath,
    noteName: entry.noteName,
    resolvedPath: entry.resolvedPath,
    needsReview: true,
    references: entry.references.map(ref => ({
      heading: '',
      alias: '',
      itemTitle: ref.sublabel ? `${ref.label} · ${ref.sublabel}` : ref.label,
      done: false,
      linkTarget: notePath,
      marker: ref.kind === 'quest' ? 'diamond' : 'arrow',
    })),
  };
}

export { mapReviewEntryRows, toReviewLinkedNoteGroup };
export type { ReviewEntryRow, ReviewReferenceRow };
