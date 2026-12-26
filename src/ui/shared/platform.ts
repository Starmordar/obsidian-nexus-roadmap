interface PlatformShortcuts {
  isMac: boolean;
  modifierKey: string;
  quickJumpTitle: string;
  quickJumpKey: string;
  previewNoteKey: string;
}

function getPlatformShortcuts(isMac = false): PlatformShortcuts {
  return {
    isMac,
    modifierKey: isMac ? '⌘' : 'Ctrl',
    quickJumpTitle: isMac ? '⌘ K' : 'Ctrl + K',
    quickJumpKey: isMac ? '⌘K' : 'Ctrl+K',
    previewNoteKey: isMac ? '⌘↵' : 'Ctrl+↵',
  };
}

export { getPlatformShortcuts };
export type { PlatformShortcuts };
