import { HEADING_SCROLL_DELAY_MS } from '../config/layout-config.ts';

/**
 * Watches for `.cr-note-heading-highlight` inside a mounted SkillTree container
 * and scrolls the nearest `.cr-drawer-body` directly to the highlighted heading.
 * Ensures deterministic heading scroll even when smooth scrollIntoView is
 * interrupted by async content insertion, layout reflows, or clip-path cards.
 */
function observePreviewHeadingScroll(containerEl: HTMLElement): () => void {
  const hostWin = containerEl.ownerDocument.defaultView ?? window;
  let settleTimer: number | null = null;
  let lastHeadingEl: HTMLElement | null = null;

  function scrollHeadingIntoDrawer(headingEl: HTMLElement, force: boolean): void {
    const drawerBody = headingEl.closest<HTMLElement>('.cr-drawer-body');
    if (!drawerBody || !headingEl.isConnected) return;

    const bodyRect = drawerBody.getBoundingClientRect();
    const headingRect = headingEl.getBoundingClientRect();
    if (bodyRect.height <= 0) return;

    const isAlreadyVisible =
      headingRect.top >= bodyRect.top + 8 &&
      headingRect.bottom <= bodyRect.bottom - 24;
    if (!force && isAlreadyVisible) return;

    const offsetWithinBody = headingRect.top - bodyRect.top + drawerBody.scrollTop;
    const maxScroll = Math.max(0, drawerBody.scrollHeight - drawerBody.clientHeight);
    const targetTop = Math.max(0, Math.min(maxScroll, offsetWithinBody - bodyRect.height * 0.28));

    drawerBody.scrollTo({ top: targetTop, behavior: 'auto' });
  }

  function scheduleScroll(headingEl: HTMLElement): void {
    if (settleTimer !== null) {
      hostWin.clearTimeout(settleTimer);
      settleTimer = null;
    }

    hostWin.requestAnimationFrame(() => {
      scrollHeadingIntoDrawer(headingEl, true);
    });

    settleTimer = hostWin.setTimeout(() => {
      settleTimer = null;
      scrollHeadingIntoDrawer(headingEl, false);
    }, HEADING_SCROLL_DELAY_MS + 60);
  }

  const observer = new MutationObserver(() => {
    const highlighted = containerEl.querySelector<HTMLElement>(
      '.cr-md-preview .cr-note-heading-highlight',
    );
    if (!highlighted) {
      lastHeadingEl = null;
      return;
    }
    if (highlighted === lastHeadingEl) return;

    lastHeadingEl = highlighted;
    scheduleScroll(highlighted);
  });

  observer.observe(containerEl, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['class'],
  });

  return () => {
    observer.disconnect();
    if (settleTimer !== null) {
      hostWin.clearTimeout(settleTimer);
      settleTimer = null;
    }
    lastHeadingEl = null;
  };
}

export { observePreviewHeadingScroll };
