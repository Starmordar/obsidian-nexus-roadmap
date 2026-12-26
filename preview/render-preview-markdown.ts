import { tokenizeMarkdownInline } from '../src/format/format-markdown-html.ts';

const RICH_LINK_RE = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]|\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g;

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
  const doc = containerEl.ownerDocument;
  const fragment = doc.createDocumentFragment();
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');

  let inCodeBlock = false;
  let codeLines: string[] = [];
  let activeList: HTMLUListElement | null = null;

  function closeList(): void {
    activeList = null;
  }

  function ensureList(): HTMLUListElement {
    if (!activeList) {
      activeList = doc.createElement('ul');
      fragment.appendChild(activeList);
    }

    return activeList;
  }

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      closeList();
      if (!inCodeBlock) {
        inCodeBlock = true;
        codeLines = [];
      } else {
        fragment.appendChild(createCodeBlockEl(doc, codeLines));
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
      const headingEl = doc.createElement(`h${level}`);
      headingEl.dataset.heading = rawTitle;
      appendRichInline(doc, headingEl, rawTitle);
      fragment.appendChild(headingEl);
      continue;
    }

    if (/^[-*_]{3,}$/.test(trimmed)) {
      closeList();
      fragment.appendChild(doc.createElement('hr'));
      continue;
    }

    if (trimmed.startsWith('>')) {
      closeList();
      const quoteEl = doc.createElement('blockquote');
      appendRichInline(doc, quoteEl, trimmed.replace(/^>\s?/, ''));
      fragment.appendChild(quoteEl);
      continue;
    }

    const taskMatch = trimmed.match(/^[-*]\s+\[([ xX])\]\s*(.*)$/);
    if (taskMatch) {
      const list = ensureList();
      const li = doc.createElement('li');
      const checkbox = doc.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.disabled = true;
      checkbox.checked = taskMatch[1].toLowerCase() === 'x';
      li.appendChild(checkbox);
      li.appendChild(doc.createTextNode(' '));
      appendRichInline(doc, li, taskMatch[2]);
      list.appendChild(li);
      continue;
    }

    const bulletMatch = trimmed.match(/^[-*+]\s+(.+)$/);
    if (bulletMatch) {
      const list = ensureList();
      const li = doc.createElement('li');
      appendRichInline(doc, li, bulletMatch[1]);
      list.appendChild(li);
      continue;
    }

    closeList();
    const paragraphEl = doc.createElement('p');
    appendRichInline(doc, paragraphEl, trimmed);
    fragment.appendChild(paragraphEl);
  }

  closeList();
  if (inCodeBlock && codeLines.length > 0) {
    fragment.appendChild(createCodeBlockEl(doc, codeLines));
  }

  containerEl.replaceChildren(fragment);
}

function createCodeBlockEl(doc: Document, codeLines: string[]): HTMLPreElement {
  const pre = doc.createElement('pre');
  const code = doc.createElement('code');
  code.textContent = codeLines.join('\n');
  pre.appendChild(code);

  return pre;
}

function appendRichInline(doc: Document, parent: HTMLElement, text: string): void {
  RICH_LINK_RE.lastIndex = 0;
  let lastIndex = 0;

  for (let match = RICH_LINK_RE.exec(text); match; match = RICH_LINK_RE.exec(text)) {
    if (match.index > lastIndex) {
      appendInlineMarkdown(doc, parent, text.slice(lastIndex, match.index));
    }

    if (match[1] !== undefined) {
      const target = match[1].trim();
      const label = (match[2] ?? match[1]).trim();
      const anchor = doc.createElement('a');
      anchor.className = 'internal-link';
      anchor.dataset.href = target;
      anchor.href = `#${target}`;
      anchor.textContent = label;
      parent.appendChild(anchor);
    } else if (match[3] !== undefined && match[4] !== undefined) {
      const anchor = doc.createElement('a');
      anchor.href = match[4];
      anchor.target = '_blank';
      anchor.rel = 'noreferrer';
      anchor.textContent = match[3];
      parent.appendChild(anchor);
    }

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    appendInlineMarkdown(doc, parent, text.slice(lastIndex));
  }
}

function appendInlineMarkdown(doc: Document, parent: HTMLElement, text: string): void {
  for (const token of tokenizeMarkdownInline(text)) {
    if (token.kind === 'code') {
      const code = doc.createElement('code');
      code.className = 'cr-code-pill';
      code.textContent = token.text;
      parent.appendChild(code);
    } else if (token.kind === 'strong') {
      const strong = doc.createElement('strong');
      strong.className = 'cr-strong';
      strong.textContent = token.text;
      parent.appendChild(strong);
    } else if (token.kind === 'em') {
      const em = doc.createElement('em');
      em.className = 'cr-em';
      em.textContent = token.text;
      parent.appendChild(em);
    } else {
      parent.appendChild(doc.createTextNode(token.text));
    }
  }
}

export { renderPreviewMarkdown };
