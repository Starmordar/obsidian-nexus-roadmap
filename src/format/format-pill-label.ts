function splitSectionLabel(raw: string): { num: string | null; title: string } {
  const clean = String(raw || '')
    .replace(/\s*(?:\(review\)|\(rr\))/gi, '')
    .trim();
  const match = clean.match(/^(\d{1,2})\.\s+(.+)$/);

  if (!match) return { num: null, title: clean };

  return {
    num: match[1].padStart(2, '0'),
    title: match[2].trim(),
  };
}

/**
 * Wraps a section pill title into at most 2 lines of `maxCharsPerLine`,
 * truncating overflow cleanly with an ellipsis.
 */
function wrapPillLines(title: string, maxCharsPerLine = 28): string[] {
  const words = title.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];

  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
      continue;
    }

    if (!current) {
      lines.push(`${word.slice(0, maxCharsPerLine - 1)}…`);
      if (lines.length === 2) return lines;
      continue;
    }

    lines.push(current);
    if (lines.length === 2) {
      lines[1] = truncateWithEllipsis(lines[1], maxCharsPerLine);
      return lines;
    }

    current = word;
  }

  if (current) {
    if (lines.length < 2) {
      lines.push(
        current.length > maxCharsPerLine
          ? `${current.slice(0, maxCharsPerLine - 1).trimEnd()}…`
          : current,
      );
    } else {
      lines[1] = truncateWithEllipsis(lines[1], maxCharsPerLine);
    }
  }

  return lines.slice(0, 2);
}

function truncateWithEllipsis(line: string, maxChars: number): string {
  if (line.length >= maxChars) {
    return `${line.slice(0, maxChars - 1).trimEnd()}…`;
  }

  return `${line}…`;
}

export { splitSectionLabel, wrapPillLines };
