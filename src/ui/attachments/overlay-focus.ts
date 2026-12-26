import { untrack } from 'svelte';
import type { Attachment } from 'svelte/attachments';

interface OverlayFocusOptions {
  getInitialFocusEl: () => HTMLElement | undefined;
  getRestoreTarget?: () => HTMLElement | null | undefined;
  shouldRestore: () => boolean;
  onMountReady?: () => void;
  deferInitialFocus?: boolean;
}

/**
 * Svelte 5 attachment that focuses an overlay's initial control on mount and
 * restores focus to the trigger/previous element when the overlay unmounts.
 */
function overlayFocus({
  getInitialFocusEl,
  getRestoreTarget,
  shouldRestore,
  onMountReady,
  deferInitialFocus = false,
}: OverlayFocusOptions): Attachment<HTMLElement> {
  return containerEl => {
    const doc = containerEl.ownerDocument;
    const hostWin = doc.defaultView ?? window;
    const activeEl = doc.activeElement;
    const capturedEl =
      activeEl && 'focus' in activeEl && typeof (activeEl as HTMLElement).focus === 'function'
        ? (activeEl as HTMLElement)
        : null;

    let initialTimer: number | null = null;
    if (deferInitialFocus) {
      // Defer to the next macrotask so opening via `/` cannot type into the input
      initialTimer = hostWin.setTimeout(() => {
        initialTimer = null;
        onMountReady?.();
        getInitialFocusEl()?.focus();
      }, 0);
    } else {
      untrack(() => {
        onMountReady?.();
        getInitialFocusEl()?.focus();
      });
    }

    return () => {
      if (initialTimer !== null) {
        hostWin.clearTimeout(initialTimer);
      }

      const target = getRestoreTarget ? getRestoreTarget() : capturedEl;
      const runRestore = () => {
        if (!shouldRestore()) return;
        if (!target?.isConnected) return;
        target.focus();
      };

      // Defer past Svelte's effect teardown so `$state` reads (e.g. `activeOverlay`) see post-flush values.
      if (deferInitialFocus) {
        hostWin.setTimeout(runRestore, 0);
      } else {
        queueMicrotask(runRestore);
      }
    };
  };
}

export { overlayFocus };
export type { OverlayFocusOptions };
