<script lang="ts">
  import { CENTER_ICON_SVG } from '../../config/topic-icons.ts';
  import { getOverallStats } from '../../model/get-roadmap-stats.ts';

  import FolderPicker from '../folder-picker/FolderPicker.svelte';
  import SvgArtwork from '../shared/SvgArtwork.svelte';
  import UiIcon from '../shared/UiIcon.svelte';
  import { getSkillTreeContext } from '../state/ui-context.ts';

  import HudFilterButton from './HudFilterButton.svelte';
  import HudIconButton from './HudIconButton.svelte';
  import HudSearchTrigger from './HudSearchTrigger.svelte';

  interface Props {
    hasActiveRoadmap: boolean;
  }

  let { hasActiveRoadmap }: Props = $props();

  const { ui, controller } = getSkillTreeContext();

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
</script>

<header
  class="cr-hud-host bg-cr-hud border-b border-cr-border shadow-[0_4px_24px_rgba(0,0,0,0.45)] z-30 shrink-0"
>
  <div class="cr-hud-bar">
    <div class="cr-hud-left flex items-center gap-2.5 min-w-0">
      <HudIconButton
        title={hasActiveRoadmap ? 'Core Overview (clear selection)' : 'Nexus Roadmap'}
        isActive={isCoreSelected}
        paddingClass="p-1.5"
        onclick={() => controller.selectCore()}
      >
        <SvgArtwork innerSvg={CENTER_ICON_SVG} />
      </HudIconButton>

      <FolderPicker />
    </div>

    {#if hasActiveRoadmap}
      <HudSearchTrigger
        isOpen={ui.activeOverlay === 'quick-jump'}
        onOpen={() => controller.openOverlay('quick-jump')}
      />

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
            onclick={() => controller.toggleReviewFilter()}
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
          onclick={() => controller.toggleSideQuestsLog()}
        />

        <span class="cr-hud-divider w-px h-5 bg-cr-border/80 shrink-0" aria-hidden="true"></span>

        <HudIconButton
          title={ui.isDrawerOpen ? 'Hide Inspector' : 'Show Inspector'}
          isActive={ui.isDrawerOpen}
          ariaMode="expanded"
          onclick={() => controller.toggleDrawer()}
        >
          <UiIcon name="panel-right" className="w-[17px] h-[17px]" filled={ui.isDrawerOpen} />
        </HudIconButton>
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
  .cr-hud-left { flex: 0 1 auto; }

  @container hud (min-width: 1080px) {
    .cr-hud-bar {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(260px, 340px) minmax(0, 1fr);
      align-items: center;
      gap: 12px;
    }
    .cr-hud-left { justify-self: start; }
    .cr-hud-right { justify-self: end; }
  }
  @container hud (max-width: 859px) {
    .cr-hud-bar { gap: 8px; padding: 10px 12px; }
    .cr-hud-left, .cr-hud-right { gap: 8px; }
  }
  @container hud (max-width: 639px) {
    .cr-hud-bar { gap: 6px; padding: 8px 10px; }
    .cr-hud-left { flex: 1 1 auto; gap: 6px; }
    .cr-hud-right { gap: 6px; }
  }
  @container hud (max-width: 459px) {
    .cr-hud-divider { display: none; }
  }
</style>
