import type { LinkedNoteGroup } from '../../model/roadmap-types.ts';
import type { SearchMatchHint } from '../../model/search-roadmap-nodes.ts';

import type { JumpNoteOptions } from './types.ts';

function resolveMatchedNote(
  linkedNotes: LinkedNoteGroup[],
  matchHint: SearchMatchHint | null,
): JumpNoteOptions | null {
  if (!matchHint || matchHint.kind !== 'note') return null;

  const target = matchHint.text.trim().toLowerCase();
  if (!target) return null;

  for (const note of linkedNotes) {
    if (note.noteName.trim().toLowerCase() === target) {
      return { notePath: note.notePath, heading: null };
    }

    for (const ref of note.references) {
      if (ref.heading.trim().toLowerCase() === target) {
        return { notePath: note.notePath, heading: ref.heading || null };
      }
      if (ref.alias.trim().toLowerCase() === target) {
        return { notePath: note.notePath, heading: ref.heading || null };
      }
    }
  }

  return null;
}

export { resolveMatchedNote };
