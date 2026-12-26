import type { Attachment } from 'svelte/attachments';

/**
 * Svelte 5 attachment dismissing open popovers, menus, and dialogs on clicks
 * outside the attached element (popout-window safe via ownerDocument.defaultView).
 */
function outsideClick(enabled: boolean, onDismiss: () => void): Attachment<HTMLElement> {
  return containerEl => {
    if (!enabled) return;

    const hostWin = containerEl.ownerDocument.defaultView ?? window;

    function handleMouseDown(event: MouseEvent) {
      const target = event.target as Node | null;
      if (target && containerEl.contains(target)) return;

      onDismiss();
    }

    hostWin.addEventListener('mousedown', handleMouseDown);

    return () => {
      hostWin.removeEventListener('mousedown', handleMouseDown);
    };
  };
}

export { outsideClick };
