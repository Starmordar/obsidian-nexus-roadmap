interface AppShortcutOptions {
  getRootEl: () => HTMLElement | undefined;
  isFolderMenuOpen: () => boolean;
  isQuickJumpOpen: () => boolean;
  isLegendOpen?: () => boolean;
  onOpenQuickJump: () => void;
  onCloseQuickJump: () => void;
  onCloseLegend?: () => void;
  onClearHighlight: () => void;
}

/**
 * Registers view-scoped keyboard shortcuts (Cmd/Ctrl+K, `/`, and Escape)
 * guarded so they only fire when the roadmap pane is the active workspace leaf.
 */
function registerAppShortcuts(
  hostWin: Window,
  {
    getRootEl,
    isFolderMenuOpen,
    isQuickJumpOpen,
    isLegendOpen,
    onOpenQuickJump,
    onCloseQuickJump,
    onCloseLegend,
    onClearHighlight,
  }: AppShortcutOptions,
): () => void {
  function handleKeydown(event: KeyboardEvent) {
    const rootEl = getRootEl();
    if (!rootEl?.isConnected) return;
    if (!isActiveWorkspaceView(rootEl)) return;

    const isCommandK =
      (event.metaKey || event.ctrlKey) &&
      !event.altKey &&
      event.key.toLowerCase() === 'k';

    if (isCommandK) {
      if (isEditableElement(event.target) && !isQuickJumpOpen()) return;
      event.preventDefault();
      if (isQuickJumpOpen()) onCloseQuickJump();
      else onOpenQuickJump();
      return;
    }

    const isSlashShortcut =
      event.key === '/' &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey;

    if (isSlashShortcut) {
      if (isEditableElement(event.target) || isFolderMenuOpen() || isQuickJumpOpen()) return;
      event.preventDefault();
      event.stopPropagation();
      onOpenQuickJump();
      return;
    }

    if (event.key !== 'Escape') return;
    if (isQuickJumpOpen()) {
      event.preventDefault();
      onCloseQuickJump();
      return;
    }
    if (isLegendOpen?.()) {
      event.preventDefault();
      onCloseLegend?.();
      return;
    }
    if (isFolderMenuOpen() || isEditableElement(event.target)) return;

    onClearHighlight();
  }

  hostWin.addEventListener('keydown', handleKeydown, { capture: true });

  return () => {
    hostWin.removeEventListener('keydown', handleKeydown, { capture: true });
  };
}

function isActiveWorkspaceView(el: HTMLElement): boolean {
  const leaf = el.closest('.workspace-leaf');
  return !leaf || leaf.classList.contains('mod-active');
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;

  return (
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.isContentEditable
  );
}

export { registerAppShortcuts };
export type { AppShortcutOptions };
