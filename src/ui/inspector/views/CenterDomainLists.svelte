<script lang="ts">
  import { getTopicArtSvg } from '../../../config/topic-icons.ts';
  import { getTopicStats } from '../../../model/get-roadmap-stats.ts';
  import type { RoadmapTopic } from '../../../model/roadmap-types.ts';

  import MiniProgressBar from '../../shared/MiniProgressBar.svelte';
  import SvgArtwork from '../../shared/SvgArtwork.svelte';
  import UiIcon from '../../shared/UiIcon.svelte';
  import { getSkillTreeContext } from '../../state/ui-context.ts';

  const { ui, controller, host } = getSkillTreeContext();

  let activeTopicRows = $derived(
    ui.data.topics.toSorted(compareTopics).map(topic => {
      const topicStats = getTopicStats(topic);
      const statusTheme = ui.theme.palette.getStatusTheme({
        done: topicStats.totalDone,
        total: topicStats.totalItems,
        needsReview: topicStats.reviewCount > 0,
        isTopicHub: true,
      });
      const frac =
        !topic.hasRoadmapFile || topicStats.totalItems === 0
          ? ui.theme.labels.stubText
          : `${topicStats.totalDone}/${topicStats.totalItems}`;
      const artSvg = getTopicArtSvg(
        topic.folder ?? topic.label,
        ui.theme.shapes.buildFallbackBadgeSvg,
      );
      return { topic, topicStats, statusTheme, frac, artSvg, folder: topic.folder ?? null };
    }),
  );

  let hiddenTopicRows = $derived(
    (ui.data.hiddenTopics ?? []).toSorted(compareTopics).map(topic => ({
      topic,
      artSvg: getTopicArtSvg(topic.folder ?? topic.label, ui.theme.shapes.buildFallbackBadgeSvg),
      folderName: topic.folder ?? topic.label,
    })),
  );

  function compareTopics(a: RoadmapTopic, b: RoadmapTopic): number {
    return a.label.localeCompare(b.label, undefined, { numeric: true, sensitivity: 'base' });
  }

  function setVisibility(event: MouseEvent, folderName: string, isVisible: boolean) {
    event.stopPropagation();
    host.onSetTopicVisibility(folderName, isVisible);
  }
</script>

<div class="flex flex-col gap-2">
  <div class="font-cr-mono text-[11px] text-cr-muted tracking-[0.12em] uppercase">
    TOP-LEVEL DOMAINS ({ui.data.topics.length})
  </div>

  {#if activeTopicRows.length === 0}
    <div class="text-xs text-cr-dim py-1.5 px-0.5">
      No visible domains in this folder. Restore a disabled domain below or select another folder.
    </div>
  {:else}
    {#each activeTopicRows as { topic, topicStats, statusTheme, frac, artSvg, folder } (topic.id)}
      <div class="cr-chamfer-card cr-card-interactive p-px flex items-stretch">
        <button
          class="flex-1 min-w-0 py-[11px] px-3 bg-transparent border-0 shadow-none text-inherit text-left cursor-pointer h-auto flex items-center gap-3"
          type="button"
          onclick={() => controller.jumpToTopic(topic.id)}
        >
          <div
            class="cr-topic-thumb w-11 h-11 shrink-0 border bg-cr-drawer p-1"
            style:--cr-thumb-border={statusTheme.border}
            style:--cr-thumb-art={statusTheme.art}
          >
            <SvgArtwork innerSvg={artSvg} />
          </div>
          <div class="flex-1 min-w-0">
            <div class="flex items-center justify-between gap-2">
              <span class="font-cr-display text-[13.5px] font-bold tracking-[0.04em] uppercase text-cr-text truncate">
                {topic.label}
              </span>
              <div class="flex items-center gap-1.5 shrink-0">
                {#if topicStats.reviewCount > 0}
                  <span class="cr-badge-rev">{ui.theme.labels.reviewTag} {topicStats.reviewCount}</span>
                {/if}
                <span class="cr-topic-frac font-cr-mono text-xs" style:--cr-thumb-art={statusTheme.art}>
                  {frac}
                </span>
              </div>
            </div>
            <MiniProgressBar percent={topicStats.totalPct * 100} color={statusTheme.bar} />
          </div>
        </button>

        {#if folder}
          <button
            class="w-9 shrink-0 inline-flex items-center justify-center bg-cr-vis-btn border-0 border-l border-cr-border rounded-none shadow-none text-cr-dim cursor-pointer p-0 h-auto transition-[color,background-color] duration-150 hover:text-cr-danger hover:bg-cr-danger/14"
            type="button"
            title="Hide domain from graph"
            aria-label="Hide {topic.label}"
            onclick={event => setVisibility(event, folder, false)}
          >
            <UiIcon name="eye-off" className="w-[15px] h-[15px] block" />
          </button>
        {/if}
      </div>
    {/each}
  {/if}
</div>

{#if hiddenTopicRows.length > 0}
  <div class="flex flex-col gap-2 mt-2 pt-3 border-t border-dashed border-cr-border">
    <div class="font-cr-mono text-[11px] text-cr-muted tracking-[0.12em] uppercase">
      DISABLED DOMAINS ({hiddenTopicRows.length})
    </div>
    {#each hiddenTopicRows as { topic, artSvg, folderName } (topic.id)}
      <div class="flex items-stretch bg-cr-disabled-card border border-dashed border-cr-border rounded-cr-card opacity-[0.78] transition-[opacity,border-color] duration-150 hover:opacity-100 hover:border-cr-border-muted">
        <div class="flex-1 min-w-0 py-[11px] px-3 flex items-center gap-3 cursor-default">
          <div class="w-11 h-11 shrink-0 border border-cr-border text-cr-dim bg-cr-deep p-1">
            <SvgArtwork innerSvg={artSvg} />
          </div>
          <div class="flex-1 min-w-0">
            <div class="font-cr-display text-[13.5px] font-bold tracking-[0.04em] uppercase text-cr-dim truncate">
              {topic.label}
            </div>
            <div class="font-cr-mono text-[10px] text-cr-muted">
              {topic.hasRoadmapFile ? 'ROADMAP DETECTED' : 'FOLDER'}
            </div>
          </div>
        </div>
        <button
          class="w-9 shrink-0 inline-flex items-center justify-center border-0 border-l border-dashed border-cr-border rounded-none shadow-none text-cr-accent bg-cr-accent/8 cursor-pointer p-0 h-auto transition-[color,background-color] duration-150 hover:bg-cr-accent/22 hover:text-cr-bright"
          type="button"
          title="Restore domain to graph"
          aria-label="Show {topic.label}"
          onclick={event => setVisibility(event, folderName, true)}
        >
          <UiIcon name="eye" className="w-[15px] h-[15px] block" />
        </button>
      </div>
    {/each}
  </div>
{/if}

<style>
  .cr-topic-thumb { border-color: var(--cr-thumb-border); color: var(--cr-thumb-art); }
  .cr-topic-frac { color: var(--cr-thumb-art); }
</style>
