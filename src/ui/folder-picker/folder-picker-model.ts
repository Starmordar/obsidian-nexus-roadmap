import type { VaultFolderOption } from '../../model/roadmap-types.ts';

interface FolderOptionRowModel {
  option: VaultFolderOption;
  isActive: boolean;
}

interface FilterFolderOptionsParams {
  options: VaultFolderOption[];
  query: string;
  activeKey: string;
}

const FOLDER_SEARCH_THRESHOLD = 5;

function filterFolderOptions({
  options,
  query,
  activeKey,
}: FilterFolderOptionsParams): FolderOptionRowModel[] {
  const trimmed = query.trim().toLowerCase();
  const hasActiveSelection = activeKey.length > 0;
  const list = trimmed
    ? options.filter(
        option =>
          option.name.toLowerCase().includes(trimmed) ||
          option.path.toLowerCase().includes(trimmed),
      )
    : options;

  return list.map(option => ({
    option,
    isActive: hasActiveSelection && option.path === activeKey,
  }));
}

function findInitialFolderIndex(options: VaultFolderOption[], activeKey: string): number {
  if (!activeKey) return 0;
  const idx = options.findIndex(option => option.path === activeKey);

  return idx >= 0 ? idx : 0;
}

export { FOLDER_SEARCH_THRESHOLD, filterFolderOptions, findInitialFolderIndex };
export type { FilterFolderOptionsParams, FolderOptionRowModel };
