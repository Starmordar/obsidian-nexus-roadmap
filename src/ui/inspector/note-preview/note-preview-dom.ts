import { HEADING_SCROLL_DELAY_MS } from '../../../config/layout-config.ts';
import { slugify } from '../../../parser/parse-wikilink.ts';

function enforceReadOnlyPreview(container: HTMLElement): void {
  container
    .querySelectorAll<HTMLInputElement>('input[type="checkbox"]')
    .forEach(checkbox => {
      checkbox.disabled = true;
      checkbox.tabIndex = -1;
    });
}

function bindPreviewInternalLinks(
  container: HTMLElement,
  targetSource: string,
  onOpenLink: (linkTarget: string, sourcePath: string, newLeaf: boolean) => void,
): void {
  container.querySelectorAll<HTMLAnchorElement>('a.internal-link').forEach(link => {
    link.addEventListener('click', event => {
      const href = link.getAttribute('data-href') || link.getAttribute('href') || '';
      if (!href) return;

      event.preventDefault();
      onOpenLink(href, targetSource, event.metaKey || event.ctrlKey);
    });
  });
}

function clearHeadingHighlights(container: HTMLElement): void {
  container
    .querySelectorAll<HTMLElement>('.cr-note-heading-highlight')
    .forEach(el => el.classList.remove('cr-note-heading-highlight'));
}

function highlightAndScrollToHeading(container: HTMLElement, heading: string): () => void {
  const targetSlug = slugify(heading);
  if (!targetSlug) return () => {};

  const headings = container.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6');
  let matched: HTMLElement | null = null;
  for (const headingEl of headings) {
    const rawText = headingEl.dataset.heading || headingEl.textContent || '';
    if (slugify(rawText) === targetSlug) {
      matched = headingEl;
      break;
    }
  }

  if (!matched) return () => {};
  matched.classList.add('cr-note-heading-highlight');

  const hostWin = container.ownerDocument.defaultView ?? window;
  const timerId = hostWin.setTimeout(() => {
    matched?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, HEADING_SCROLL_DELAY_MS);

  return () => {
    hostWin.clearTimeout(timerId);
  };
}

export {
  bindPreviewInternalLinks,
  clearHeadingHighlights,
  enforceReadOnlyPreview,
  highlightAndScrollToHeading,
};
