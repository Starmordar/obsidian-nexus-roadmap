interface TextHighlightSegment {
  text: string;
  isMatch: boolean;
}

/**
 * Splits `text` into plain and matched segments for case-insensitive token highlighting
 * without HTML string injection.
 */
function splitHighlightedText(text: string, query: string): TextHighlightSegment[] {
  const tokens = collectHighlightTokens(query);
  if (tokens.length === 0 || text.length === 0) {
    return [{ text, isMatch: false }];
  }

  const ranges = findMergedMatchRanges(text.toLowerCase(), tokens);
  if (ranges.length === 0) {
    return [{ text, isMatch: false }];
  }

  return sliceSegments(text, ranges);
}

function collectHighlightTokens(query: string): string[] {
  const unique = new Set(
    query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean),
  );

  return [...unique].toSorted((a, b) => b.length - a.length);
}

function findMergedMatchRanges(
  lowerText: string,
  tokens: string[],
): Array<[number, number]> {
  const raw: Array<[number, number]> = [];

  for (const token of tokens) {
    let idx = lowerText.indexOf(token);
    while (idx !== -1) {
      raw.push([idx, idx + token.length]);
      idx = lowerText.indexOf(token, idx + token.length);
    }
  }

  if (raw.length === 0) return [];

  raw.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const merged: Array<[number, number]> = [raw[0]];

  for (let i = 1; i < raw.length; i++) {
    const [start, end] = raw[i];
    const last = merged[merged.length - 1];
    if (start <= last[1]) {
      last[1] = Math.max(last[1], end);
    } else {
      merged.push([start, end]);
    }
  }

  return merged;
}

function sliceSegments(
  text: string,
  ranges: Array<[number, number]>,
): TextHighlightSegment[] {
  const segments: TextHighlightSegment[] = [];
  let cursor = 0;

  for (const [start, end] of ranges) {
    if (start > cursor) {
      segments.push({ text: text.slice(cursor, start), isMatch: false });
    }
    segments.push({ text: text.slice(start, end), isMatch: true });
    cursor = end;
  }

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), isMatch: false });
  }

  return segments;
}

export { splitHighlightedText };
export type { TextHighlightSegment };
