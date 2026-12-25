<script lang="ts">
  import { CENTER_ICON_SVG } from '../../config/topic-icons.ts';
  import { getOverallStats } from '../../model/get-roadmap-stats.ts';

  import SvgArtwork from '../components/SvgArtwork.svelte';
  import { getSkillTreeContext } from '../state/ui-context.ts';

  import FolderPicker from './FolderPicker.svelte';
  import HudDrawerToggle from './HudDrawerToggle.svelte';
  import HudFilterButton from './HudFilterButton.svelte';
  import HudSearchTrigger from './HudSearchTrigger.svelte';

  interface Props {
    hasActiveRoadmap: boolean;
    onFolderMenuOpenChange?: (isOpen: boolean) => void;
    folderOpenSignal?: number;
    folderCloseSignal?: number;
    isQuickJumpOpen?: boolean;
    onOpenQuickJump: () => void;
  }

  let {
    hasActiveRoadmap,
    onFolderMenuOpenChange,
    folderOpenSignal = 0,
    folderCloseSignal = 0,
    isQuickJumpOpen = false,
    onOpenQuickJump,
  }: Props = $props();

  const { ui, actions } = getSkillTreeContext();

  let stats = $derived(getOverallStats(ui.data));
  let isReviewActive = $derived(ui.highlightMode.kind === 'review');
  let isQuestsActive = $derived(ui.highlightMode.kind === 'outer-orbit');
  let showReviewButton = $derived(stats.reviewCount > 0 || isReviewActive);
  let isCoreSelected = $derived(
    hasActiveRoadmap &&
      ui.selectedTarget.type === 'center' &&
      ui.isDrawerOpen &&
      ui.highlightMode.kind === 'none',
  );

  function handleToggleDrawer() {
    if (ui.isDrawerOpen) actions.onCloseDrawer();
    else actions.onOpenDrawer();
  }
</script>

<header
  class="cr-hud-host bg-cr-hud border-b border-cr-border shadow-[0_4px_24px_rgba(0,0,0,0.45)] z-30 shrink-0"
>
  <div class="cr-hud-bar">
    <div class="cr-hud-left flex items-center gap-2.5 min-w-0">
      <span class="cr-chamfer-wrap cr-core-wrap shrink-0">
        <button
          class="cr-chamfer-btn cr-core-btn w-9 h-9 p-1.5 flex items-center justify-center text-cr-accent cursor-pointer shrink-0"
          type="button"
          title={hasActiveRoadmap ? 'Core Overview (clear selection)' : 'Nexus Roadmap'}
          aria-pressed={isCoreSelected}
          onclick={actions.onSelectCore}
        >
          <SvgArtwork innerSvg={CENTER_ICON_SVG} />
        </button>
      </span>

      <FolderPicker
        onOpenChange={onFolderMenuOpenChange}
        openSignal={folderOpenSignal}
        closeSignal={folderCloseSignal}
      />
    </div>

    {#if hasActiveRoadmap}
      <HudSearchTrigger isOpen={isQuickJumpOpen} onOpen={onOpenQuickJump} />

      <div class="cr-hud-right flex items-center gap-2.5 shrink-0">
        {#if showReviewButton}
          <HudFilterButton
            label="REVIEW"
            count={stats.reviewCount}
            variant="yellow"
            indicator="dot"
            isActive={isReviewActive}
            title={isReviewActive
              ? 'Clear review filter'
              : 'Highlight review notes & open Reviews log'}
            onclick={actions.onToggleReviewFilter}
          />
        {/if}

        <HudFilterButton
          label="SIDE QUESTS"
          shortLabel="QUESTS"
          count={stats.activeQuests}
          variant="accent"
          indicator="diamond"
          isActive={isQuestsActive}
          title={isQuestsActive
            ? 'Clear Side Quests filter'
            : 'Highlight Outer Orbit & open Side Quests'}
          onclick={actions.onOpenSideQuestsLog}
        />

        <span class="cr-hud-divider w-px h-5 bg-cr-border/80 shrink-0" aria-hidden="true"></span>

        <HudDrawerToggle isOpen={ui.isDrawerOpen} onToggle={handleToggleDrawer} />
      </div>
    {/if}
  </div>
</header>

<style>
  .cr-hud-bar {
    display: flex;
    flex-wrap: nowrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 10px 16px;
  }

  .cr-hud-left {
    flex: 0 1 auto;
  }

  @container hud (min-width: 1080px) {
    .cr-hud-bar {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(260px, 340px) minmax(0, 1fr);
      align-items: center;
      gap: 12px;
    }

    .cr-hud-left {
      justify-self: start;
    }

    .cr-hud-right {
      justify-self: end;
    }
  }

  @container hud (max-width: 859px) {
    .cr-hud-bar {
      gap: 8px;
      padding: 10px 12px;
    }

    .cr-hud-left,
    .cr-hud-right {
      gap: 8px;
    }
  }

  @container hud (max-width: 639px) {
    .cr-hud-bar {
      gap: 6px;
      padding: 8px 10px;
    }

    .cr-hud-left {
      flex: 1 1 auto;
      gap: 6px;
    }

    .cr-hud-right {
      gap: 6px;
    }
  }

  @container hud (max-width: 459px) {
    .cr-hud-divider {
      display: none;
    }
  }

  .cr-core-wrap {
    filter: drop-shadow(0 0 6px rgba(var(--cr-accent-rgb), 0.14));
  }

  .cr-core-wrap:hover {
    filter: drop-shadow(0 0 8px rgba(var(--cr-yellow-rgb), 0.28));
  }

  .cr-core-btn {
    --cr-chamfer-border: rgba(var(--cr-accent-rgb), 0.65);
    --cr-chamfer-bg: var(--cr-bg-surface);
  }

  .cr-core-btn:hover {
    --cr-chamfer-border: var(--cr-yellow);
    --cr-chamfer-bg: var(--cr-bg-surface-hover);
    color: var(--cr-yellow);
  }
</style>
