<script lang="ts">
  import { CENTER_ICON_SVG } from '../../config/topic-icons.ts';
  import { getOverallStats } from '../../model/get-roadmap-stats.ts';

  import SvgArtwork from '../components/SvgArtwork.svelte';
  import { getSkillTreeContext } from '../state/ui-context.ts';

  import FolderPicker from './FolderPicker.svelte';
  import HudProgressBars from './HudProgressBars.svelte';

  interface Props {
    onFolderMenuOpenChange?: (isOpen: boolean) => void;
  }

  let { onFolderMenuOpenChange }: Props = $props();

  const { ui, actions } = getSkillTreeContext();

  let stats = $derived(getOverallStats(ui.data));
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

    <FolderPicker onOpenChange={onFolderMenuOpenChange} />
  </div>

  <HudProgressBars {stats} />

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
