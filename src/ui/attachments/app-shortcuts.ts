import type { Attachment } from 'svelte/attachments';

import type { ActiveOverlay } from '../state/types.ts';

interface AppShortcutOptions {
  getActiveOverlay: () => ActiveOverlay;
  onOpenQuickJump: () => void;
  onToggleQuickJump: () => void;
  onCloseOverlay: () => void;
  onClearHighlight: () => void;
}

/**
 * Svelte 5 attachment registering view-scoped keyboard shortcuts (`Cmd/Ctrl+K`,
 * `/`, and `Escape`) on the element's host window, guarded to the active workspace leaf.
 */
function appShortcuts({
  getActiveOverlay,
  onOpenQuickJump,
  onToggleQuickJump,
  onCloseOverlay,
  onClearHighlight,
}: AppShortcutOptions): Attachment<HTMLElement> {
  return rootEl => {
    const hostWin = rootEl.ownerDocument.defaultView ?? window;

    function handleKeydown(event: KeyboardEvent) {
      if (!rootEl.isConnected || !isActiveWorkspaceView(rootEl)) return;

      const activeOverlay = getActiveOverlay();

      const isCommandK =
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        event.key.toLowerCase() === 'k';

      if (isCommandK) {
        if (isEditableElement(event.target) && activeOverlay !== 'quick-jump') return;
        event.preventDefault();
        onToggleQuickJump();
        return;
      }

      const isSlashShortcut =
        event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey;

      if (isSlashShortcut) {
        const isBlockingOverlay =
          activeOverlay === 'folder' || activeOverlay === 'quick-jump';
        if (isEditableElement(event.target) || isBlockingOverlay) return;
        event.preventDefault();
        event.stopPropagation();
        onOpenQuickJump();
        return;
      }

      if (event.key !== 'Escape') return;
      if (activeOverlay !== 'none') {
        event.preventDefault();
        event.stopPropagation();
        onCloseOverlay();
        return;
      }
      if (isEditableElement(event.target)) return;

      onClearHighlight();
    }

    hostWin.addEventListener('keydown', handleKeydown, { capture: true });

    return () => {
      hostWin.removeEventListener('keydown', handleKeydown, { capture: true });
    };
  };
}

function isActiveWorkspaceView(el: HTMLElement): boolean {
  const leaf = el.closest('.workspace-leaf');
  return !leaf || leaf.classList.contains('mod-active');
}

function isEditableElement(target: EventTarget | null): boolean {
  if (typeof target !== 'object' || target === null || !('tagName' in target)) {
    return false;
  }

  const element = target as { tagName?: unknown; isContentEditable?: unknown };
  return (
    element.tagName === 'INPUT' ||
    element.tagName === 'TEXTAREA' ||
    element.isContentEditable === true
  );
}

export { appShortcuts };
export type { AppShortcutOptions };
