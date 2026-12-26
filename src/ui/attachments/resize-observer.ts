import { untrack } from 'svelte';
import type { Attachment } from 'svelte/attachments';

function observeCanvasHost(
  onReady: (el: HTMLElement) => void,
  onResize: () => void,
): Attachment<HTMLElement> {
  return el => {
    untrack(() => onReady(el));

    const observer = new ResizeObserver(() => {
      onResize();
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
    };
  };
}

function observeParentWidth(onWidthChange: (width: number) => void): Attachment<HTMLElement> {
  return el => {
    const parentEl = el.parentElement;
    if (!parentEl) return;

    untrack(() => onWidthChange(parentEl.clientWidth));

    const observer = new ResizeObserver(() => {
      onWidthChange(parentEl.clientWidth);
    });
    observer.observe(parentEl);

    return () => {
      observer.disconnect();
    };
  };
}

export { observeCanvasHost, observeParentWidth };
