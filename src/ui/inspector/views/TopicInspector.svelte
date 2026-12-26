<script lang="ts">
  import { getTopicArtSvg } from '../../../config/topic-icons.ts';
  import { getTopicStats } from '../../../model/get-roadmap-stats.ts';
  import type { RoadmapTopic } from '../../../model/roadmap-types.ts';

  import EmptyStateBox from '../../shared/EmptyStateBox.svelte';
  import MiniProgressBar from '../../shared/MiniProgressBar.svelte';
  import OpenInObsidianButton from '../../shared/OpenInObsidianButton.svelte';
  import SvgArtwork from '../../shared/SvgArtwork.svelte';
  import { getSkillTreeContext } from '../../state/ui-context.ts';
  import DrawerCloseButton from '../DrawerCloseButton.svelte';

  import TopicSectionsList from './TopicSectionsList.svelte';

  interface Props {
    topic: RoadmapTopic;
  }

  let { topic }: Props = $props();

  const { ui, controller, host } = getSkillTreeContext();

  let stats = $derived(getTopicStats(topic));
  let statusTheme = $derived(
    ui.theme.palette.getStatusTheme({
      done: stats.totalDone,
      total: stats.totalItems,
      needsReview: stats.reviewCount > 0,
      isTopicHub: true,
    }),
  );
  let artSvg = $derived(
    getTopicArtSvg(topic.folder ?? topic.label, ui.theme.shapes.buildFallbackBadgeSvg),
  );

  function handleOpenTopicRoadmap(event: MouseEvent) {
    if (!topic.sourcePath) return;
    host.onOpenLink(topic.sourcePath, topic.sourcePath, event.metaKey || event.ctrlKey);
  }
</script>

<div class="cr-drawer-header">
  <div class="flex items-center justify-between">
    <button class="cr-back-btn" type="button" onclick={() => controller.selectCore()}>← CORE</button>
    <div class="flex items-center gap-2">
      {#if topic.hasRoadmapFile && topic.sourcePath}
        <OpenInObsidianButton
          label="OPEN ROADMAP"
          targetLabel="roadmap"
          onclick={handleOpenTopicRoadmap}
        />
      {/if}
      <DrawerCloseButton />
    </div>
  </div>

  <div class="flex items-center gap-4">
    <div
      class="cr-topic-badge w-[92px] h-[92px] shrink-0 border bg-cr-surface p-2 [clip-path:var(--cr-clip-icon-lg)]"
      style:--cr-tone-border={statusTheme.border}
      style:--cr-tone={statusTheme.art}
    >
      <SvgArtwork innerSvg={artSvg} />
    </div>
    <div class="flex-1 min-w-0">
      <div class="font-cr-mono text-[10px] tracking-[0.12em] text-cr-muted">{topic.serial}</div>
      <h2 class="mt-0.5 mb-0 font-cr-display text-[21px] font-bold tracking-[0.05em] uppercase text-cr-text leading-[1.15]">
        {topic.label}
      </h2>
      <div class="cr-tone-text font-cr-mono text-xs mt-1" style:--cr-tone={statusTheme.art}>
        {stats.totalItems === 0
          ? 'UNMAPPED STUB'
          : `${stats.totalDone}/${stats.totalItems} DONE · ${Math.round(stats.totalPct * 100)}%`}
      </div>
      <MiniProgressBar percent={stats.totalPct * 100} color={statusTheme.bar} spacingClass="mt-2" />
    </div>
  </div>
</div>

<div class="cr-drawer-body">
  {#if !topic.hasRoadmapFile || topic.sections.length === 0}
    <EmptyStateBox title="UNMAPPED STUB">
      <p class="text-xs text-cr-muted mt-1.5 mb-0 leading-[1.5]">
        {#if topic.folder}
          No <code>{ui.settings.roadmapFilename}</code> found in
          <code>{topic.sourcePath || topic.folder}</code> yet.
        {:else}
          No roadmap file detected in this folder yet.
        {/if}
      </p>
    </EmptyStateBox>
  {:else}
    <TopicSectionsList {topic} />
  {/if}
</div>

<style>
  .cr-topic-badge { border-color: var(--cr-tone-border); color: var(--cr-tone); }
  .cr-tone-text { color: var(--cr-tone); }
</style>
