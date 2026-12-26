import { escapeHtml, formatMarkdownInline } from '../src/format/format-markdown-html.ts';

/**
 * Lightweight browser-only stand-in for Obsidian's MarkdownRenderer.render.
 * Produces read-only headings (with data-heading for scroll highlighting),
 * disabled task checkboxes, internal-link anchors, code blocks, quotes, and lists.
 */
function renderPreviewMarkdown({
  markdown,
  containerEl,
}: {
  markdown: string;
  containerEl: HTMLElement;
}): void {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const htmlParts: string[] = [];
  let inCodeBlock = false;
  let codeLines: string[] = [];
  let inList = false;

  const closeList = () => {
    if (!inList) return;
    htmlParts.push('</ul>');
    inList = false;
  };

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      closeList();
      if (!inCodeBlock) {
        inCodeBlock = true;
        codeLines = [];
      } else {
        htmlParts.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
        inCodeBlock = false;
      }
      continue;
    }

    if (inCodeBlock) {
      codeLines.push(line);
      continue;
    }

    const trimmed = line.trim();
    if (!trimmed) {
      closeList();
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      closeList();
      const level = headingMatch[1].length;
      const rawTitle = headingMatch[2].trim();
      htmlParts.push(
        `<h${level} data-heading="${escapeHtml(rawTitle)}">${formatRichInline(rawTitle)}</h${level}>`,
      );
      continue;
    }

    if (/^[-*_]{3,}$/.test(trimmed)) {
      closeList();
      htmlParts.push('<hr />');
      continue;
    }

    if (trimmed.startsWith('>')) {
      closeList();
      const body = trimmed.replace(/^>\s?/, '');
      htmlParts.push(`<blockquote>${formatRichInline(body)}</blockquote>`);
      continue;
    }

    const taskMatch = trimmed.match(/^[-*]\s+\[([ xX])\]\s*(.*)$/);
    if (taskMatch) {
      if (!inList) {
        htmlParts.push('<ul>');
        inList = true;
      }
      const checkedAttr = taskMatch[1].toLowerCase() === 'x' ? ' checked' : '';
      htmlParts.push(
        `<li><input type="checkbox" disabled${checkedAttr} /> ${formatRichInline(taskMatch[2])}</li>`,
      );
      continue;
    }

    const bulletMatch = trimmed.match(/^[-*+]\s+(.+)$/);
    if (bulletMatch) {
      if (!inList) {
        htmlParts.push('<ul>');
        inList = true;
      }
      htmlParts.push(`<li>${formatRichInline(bulletMatch[1])}</li>`);
      continue;
    }

    closeList();
    htmlParts.push(`<p>${formatRichInline(trimmed)}</p>`);
  }

  closeList();
  if (inCodeBlock && codeLines.length > 0) {
    htmlParts.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
  }

  containerEl.innerHTML = htmlParts.join('\n');
}

function formatRichInline(text: string): string {
  const withInline = formatMarkdownInline(text);

  return withInline
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_match, rawTarget: string, rawAlias?: string) => {
      const target = rawTarget.trim();
      const label = (rawAlias ?? rawTarget).trim();
      return `<a class="internal-link" data-href="${target}" href="#${target}">${label}</a>`;
    })
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, (_match, label: string, url: string) => {
      return `<a href="${url}" target="_blank" rel="noreferrer">${label}</a>`;
    });
}

export { renderPreviewMarkdown };
