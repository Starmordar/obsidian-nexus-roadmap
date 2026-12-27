import { renderObsidianNoteHtml } from '../../src/format/format-markdown-html.ts';

import { hydratePreviewMermaidBlocks } from './render-mermaid-preview.ts';

/**
 * Browser-only stand-in for Obsidian's `MarkdownRenderer.render`.
 * Delegates Markdown-to-HTML compilation to the shared `marked`-backed
 * `renderObsidianNoteHtml` formatter, mounts the parsed DOM nodes safely,
 * and synchronously hydrates Mermaid diagram previews before scroll layout.
 */
function renderPreviewMarkdown({
  markdown,
  containerEl,
}: {
  markdown: string;
  containerEl: HTMLElement;
}): void {
  const html = renderObsidianNoteHtml(markdown);
  if (!html) {
    containerEl.replaceChildren();
    return;
  }

  const parsedDoc = new DOMParser().parseFromString(html, 'text/html');
  const targetDoc = containerEl.ownerDocument;
  const nodes = Array.from(parsedDoc.body.childNodes).map(node => targetDoc.importNode(node, true));
  containerEl.replaceChildren(...nodes);
  hydratePreviewMermaidBlocks(containerEl);
}

export { renderPreviewMarkdown };
