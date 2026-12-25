interface MenuDismissOptions {
  containerEl: HTMLElement;
  onDismiss: (restoreFocus: boolean) => void;
}

/**
 * Registers outside-click and capture-phase Escape listeners on the host window
 * so open dropdown menus dismiss cleanly across Obsidian's popout windows too.
 */
function registerMenuDismiss({ containerEl, onDismiss }: MenuDismissOptions): () => void {
  const hostWin = containerEl.ownerDocument.defaultView ?? window;

  function handleOutsideClick(event: MouseEvent) {
    const target = event.target as Node | null;
    if (target && containerEl.contains(target)) return;

    onDismiss(false);
  }

  function handleGlobalKeydown(event: KeyboardEvent) {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    onDismiss(true);
  }

  hostWin.addEventListener('mousedown', handleOutsideClick);
  hostWin.addEventListener('keydown', handleGlobalKeydown, true);

  return () => {
    hostWin.removeEventListener('mousedown', handleOutsideClick);
    hostWin.removeEventListener('keydown', handleGlobalKeydown, true);
  };
}

export { registerMenuDismiss };
export type { MenuDismissOptions };
