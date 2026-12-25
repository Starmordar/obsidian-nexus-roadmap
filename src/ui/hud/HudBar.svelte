<script lang="ts">
  import { CENTER_ICON_SVG } from '../../config/topic-icons.ts';
  import { getOverallStats } from '../../model/get-roadmap-stats.ts';

  import SvgArtwork from '../components/SvgArtwork.svelte';
  import { getSkillTreeContext } from '../state/ui-context.ts';

  import FolderPicker from './FolderPicker.svelte';

  interface Props {
    onFolderMenuOpenChange?: (isOpen: boolean) => void;
    folderCloseSignal?: number;
    isQuickJumpOpen?: boolean;
    onOpenQuickJump: () => void;
  }

  let {
    onFolderMenuOpenChange,
    folderCloseSignal = 0,
    isQuickJumpOpen = false,
    onOpenQuickJump,
  }: Props = $props();

  const { ui, actions } = getSkillTreeContext();

  let stats = $derived(getOverallStats(ui.data));
  const isMac =
    typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const shortcutModifier = isMac ? '⌘' : 'Ctrl';
  const shortcutTitle = isMac ? '⌘ K' : 'Ctrl + K';
</script>

<header
  class="bg-cr-hud border-b border-cr-border shadow-[0_4px_24px_rgba(0,0,0,0.45)] z-30 shrink-0 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3"
>
  <div class="flex items-center gap-2.5 min-w-0">
    <button
      class="w-[38px] h-[38px] p-1 flex items-center justify-center border border-cr-accent/70 bg-cr-surface text-cr-accent cursor-pointer rounded-cr-btn shadow-[0_0_12px_rgba(var(--cr-accent-rgb),0.14)] [clip-path:var(--cr-clip-btn)] shrink-0 transition-[background-color,border-color,box-shadow] duration-150 hover:bg-cr-surface-hover hover:border-cr-yellow hover:text-cr-yellow hover:shadow-[0_0_14px_rgba(var(--cr-yellow-rgb),0.24)]"
      type="button"
      title="Select Core Overview"
      onclick={actions.onSelectCore}
    >
      <SvgArtwork innerSvg={CENTER_ICON_SVG} />
    </button>

    <FolderPicker onOpenChange={onFolderMenuOpenChange} closeSignal={folderCloseSignal} />
  </div>

  <button
    class={[
      'flex-1 min-w-[200px] max-w-[330px] h-[38px] px-3.5 inline-flex items-center justify-between gap-3 [background:var(--cr-bg-trigger)] border rounded-cr-btn shadow-none text-left cursor-pointer [clip-path:var(--cr-clip-btn)] transition-[background-color,border-color,box-shadow] duration-150 hover:bg-cr-surface-hover hover:border-cr-accent',
      isQuickJumpOpen
        ? '[background:var(--cr-bg-surface-hover)] border-cr-accent shadow-[0_0_0_1px_rgba(var(--cr-accent-rgb),0.35)]'
        : 'border-cr-accent/55',
    ]}
    type="button"
    title="Quick jump ({shortcutTitle} or /)"
    aria-haspopup="dialog"
    aria-expanded={isQuickJumpOpen}
    onclick={onOpenQuickJump}
  >
    <span class="flex items-center gap-2.5 min-w-0">
      <svg
        viewBox="0 0 24 24"
        class="w-4 h-4 text-cr-accent shrink-0"
        fill="none"
        stroke="currentColor"
        stroke-width="2.2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="M21 21l-4.35-4.35" />
      </svg>
      <span class="font-cr-body text-[13px] font-semibold tracking-normal text-cr-text truncate">
        Jump to domain or section...
      </span>
    </span>

    <span
      class="inline-flex items-center gap-1 px-1.5 py-0.5 bg-cr-surface border border-cr-border-muted rounded-[2px] font-cr-mono text-[11px] font-semibold leading-none text-cr-text shrink-0"
      aria-hidden="true"
    >
      <span class={isMac ? 'font-sans text-[12px] leading-none' : 'text-[10.5px] leading-none'}>
        {shortcutModifier}
      </span>
      <span class="leading-none">K</span>
    </span>
  </button>

  <div class="flex items-center gap-2.5">
    <button
      class={[
        'inline-flex items-center gap-2 px-3 py-1.5 font-cr-display text-xs font-bold tracking-[0.06em] uppercase cursor-pointer shadow-none h-auto rounded-cr-btn [clip-path:var(--cr-clip-btn)] transition-[background-color,box-shadow] duration-150 border border-cr-yellow/85 bg-cr-yellow/14 text-cr-yellow hover:bg-cr-yellow/26',
        ui.highlightMode.kind === 'review' && 'shadow-[0_0_0_2px_var(--cr-yellow)]! bg-cr-yellow/26!',
      ]}
      type="button"
      onclick={actions.onToggleReviewFilter}
    >
      <span class="inline-block w-2 h-2 rounded-full bg-cr-yellow shadow-[0_0_6px_rgba(var(--cr-yellow-rgb),0.75)]"></span>
      <span>NEEDS REVIEW (<span>{stats.reviewCount}</span>)</span>
    </button>

    <button
      class={[
        'inline-flex items-center gap-2 px-3 py-1.5 font-cr-display text-xs font-bold tracking-[0.06em] uppercase cursor-pointer shadow-none h-auto rounded-cr-btn [clip-path:var(--cr-clip-btn)] transition-[background-color,box-shadow] duration-150 border border-cr-accent/65 bg-cr-accent/10 text-cr-accent hover:bg-cr-accent/22',
        ui.highlightMode.kind === 'outer-orbit' && 'shadow-[0_0_0_2px_var(--cr-accent)]! bg-cr-accent/24!',
      ]}
      type="button"
      onclick={actions.onOpenSideQuestsLog}
    >
      <span class="inline-block w-2 h-2 rotate-45 bg-cr-accent"></span>
      <span>SIDE QUESTS ({stats.activeQuests})</span>
    </button>
  </div>
</header>
