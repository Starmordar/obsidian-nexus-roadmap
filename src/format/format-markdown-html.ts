type InlineMarkdownTokenKind = 'text' | 'code' | 'strong' | 'em';

interface InlineMarkdownToken {
  kind: InlineMarkdownTokenKind;
  text: string;
}

const INLINE_EMPHASIS_RE =
  /\*\*([^*]+)\*\*|(^|[\s([{"'])__([^_\n]+?)__(?=$|[\s.,;:!?)\]}"'])|\*([^*\n]+)\*|(^|[\s([{"'])_([^_\n]+?)_(?=$|[\s.,;:!?)\]}"'])/g;

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function tokenizeMarkdownInline(text: string): InlineMarkdownToken[] {
  const tokens: InlineMarkdownToken[] = [];
  const raw = String(text || '');

  for (const segment of raw.split(/(`[^`]+`)/g)) {
    if (!segment) continue;
    if (segment.startsWith('`') && segment.endsWith('`') && segment.length > 2) {
      tokens.push({ kind: 'code', text: segment.slice(1, -1) });
      continue;
    }

    appendEmphasisTokens(segment, tokens);
  }

  return tokens;
}

function appendEmphasisTokens(segment: string, tokens: InlineMarkdownToken[]): void {
  INLINE_EMPHASIS_RE.lastIndex = 0;
  let lastIndex = 0;

  for (
    let match = INLINE_EMPHASIS_RE.exec(segment);
    match;
    match = INLINE_EMPHASIS_RE.exec(segment)
  ) {
    const matchIndex = match.index;
    const leadingPrefix = match[2] ?? match[5] ?? '';
    const beforeEnd = matchIndex + leadingPrefix.length;

    if (beforeEnd > lastIndex) {
      tokens.push({ kind: 'text', text: segment.slice(lastIndex, beforeEnd) });
    }

    if (match[1] !== undefined) {
      tokens.push({ kind: 'strong', text: match[1] });
    } else if (match[3] !== undefined) {
      tokens.push({ kind: 'strong', text: match[3] });
    } else if (match[4] !== undefined) {
      tokens.push({ kind: 'em', text: match[4] });
    } else if (match[6] !== undefined) {
      tokens.push({ kind: 'em', text: match[6] });
    }

    lastIndex = matchIndex + match[0].length;
  }

  if (lastIndex < segment.length) {
    tokens.push({ kind: 'text', text: segment.slice(lastIndex) });
  }
}

function formatMarkdownInline(text: string): string {
  return tokenizeMarkdownInline(text)
    .map(token => {
      const escaped = escapeHtml(token.text);
      if (token.kind === 'code') return `<code class="cr-code-pill">${escaped}</code>`;
      if (token.kind === 'strong') return `<strong class="cr-strong">${escaped}</strong>`;
      if (token.kind === 'em') return `<em class="cr-em">${escaped}</em>`;
      return escaped;
    })
    .join('');
}

/**
 * Converts a plain markdown note section body into lightweight read-only HTML
 * (fenced code blocks, blockquotes, bullet lists, and paragraphs).
 */
function formatNoteBodyHtml(body: string): string {
  if (!body.trim()) return '';

  const lines = body.split('\n');
  const htmlBlocks: string[] = [];
  let inCode = false;
  let codeLines: string[] = [];

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      if (!inCode) {
        inCode = true;
        codeLines = [];
      } else {
        htmlBlocks.push(buildCodePre(codeLines));
        inCode = false;
      }
      continue;
    }

    if (inCode) {
      codeLines.push(line);
      continue;
    }

    htmlBlocks.push(formatBodyLine(line.trim()));
  }

  if (inCode && codeLines.length > 0) {
    htmlBlocks.push(buildCodePre(codeLines));
  }

  return htmlBlocks.join('');
}

function formatBodyLine(trimmed: string): string {
  if (!trimmed) return '<div class="cr-note-spacer"></div>';

  if (trimmed.startsWith('>')) {
    const content = formatMarkdownInline(trimmed.replace(/^>\s?/, ''));
    return `<blockquote class="cr-note-quote">${content}</blockquote>`;
  }

  if (/^[-*]\s+/.test(trimmed)) {
    const content = formatMarkdownInline(trimmed.replace(/^[-*]\s+/, ''));
    return `<div class="cr-note-bullet"><span class="cr-note-dot">•</span><span>${content}</span></div>`;
  }

  return `<p class="cr-note-p">${formatMarkdownInline(trimmed)}</p>`;
}

function buildCodePre(codeLines: string[]): string {
  return `<pre class="cr-note-pre"><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`;
}

export { escapeHtml, formatMarkdownInline, formatNoteBodyHtml, tokenizeMarkdownInline };
export type { InlineMarkdownToken, InlineMarkdownTokenKind };
