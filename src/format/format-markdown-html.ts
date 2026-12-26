function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatMarkdownInline(text: string): string {
  const escaped = escapeHtml(text);

  return escaped
    .split(/(`[^`]+`)/g)
    .map(formatInlineSegment)
    .join('');
}

function formatInlineSegment(segment: string): string {
  if (segment.startsWith('`') && segment.endsWith('`') && segment.length > 2) {
    return `<code class="cr-code-pill">${segment.slice(1, -1)}</code>`;
  }

  return segment
    .replace(/\*\*([^*]+)\*\*/g, '<strong class="cr-strong">$1</strong>')
    .replace(
      /(^|[\s([{"'])__([^_\n]+?)__(?=$|[\s.,;:!?)\]}"'])/g,
      '$1<strong class="cr-strong">$2</strong>',
    )
    .replace(/\*([^*\n]+)\*/g, '<em class="cr-em">$1</em>')
    .replace(
      /(^|[\s([{"'])_([^_\n]+?)_(?=$|[\s.,;:!?)\]}"'])/g,
      '$1<em class="cr-em">$2</em>',
    );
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

export { escapeHtml, formatMarkdownInline, formatNoteBodyHtml };
