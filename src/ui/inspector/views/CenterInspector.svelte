<script lang="ts">
  import { CAMERA_CONFIG } from '../../../config/layout-config.ts';
  import { CENTER_ICON_SVG, getTopicArtSvg } from '../../../config/topic-icons.ts';
  import { getOverallStats, getTopicStats } from '../../../model/get-roadmap-stats.ts';
  import type { RoadmapTopic } from '../../../model/roadmap-types.ts';
  import { getGraphDisplayName, normalizeBasePathKey } from '../../../model/topic-visibility.ts';

  import DrawerCloseButton from '../../components/DrawerCloseButton.svelte';
  import MiniProgressBar from '../../components/MiniProgressBar.svelte';
  import SvgArtwork from '../../components/SvgArtwork.svelte';
  import { getSkillTreeContext } from '../../state/ui-context.ts';

  const { ui, actions } = getSkillTreeContext();

  let stats = $derived(getOverallStats(ui.data));
  let activePath = $derived(normalizeBasePathKey(ui.settings.roadmapBasePath));
  let graphTitle = $derived(getGraphDisplayName(activePath).toUpperCase());

  let activeTopicRows = $derived(
    ui.data.topics.toSorted(compareTopicsAscending).map(topic => {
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

      return { topic, topicStats, statusTheme, frac, artSvg };
    }),
  );

  let hiddenTopicRows = $derived(
    (ui.data.hiddenTopics ?? []).toSorted(compareTopicsAscending).map(topic => ({
      topic,
      artSvg: getTopicArtSvg(
        topic.folder ?? topic.label,
        ui.theme.shapes.buildFallbackBadgeSvg,
      ),
      folderName: topic.folder ?? topic.label,
    })),
  );

  function compareTopicsAscending(a: RoadmapTopic, b: RoadmapTopic): number {
    return a.label.localeCompare(b.label, undefined, { numeric: true, sensitivity: 'base' });
  }

  function handleJumpToTopic(topic: RoadmapTopic) {
    actions.onSelectTarget({ type: 'topic', id: topic.id });
    actions.onFocusNode(topic.x, topic.y, CAMERA_CONFIG.defaultFocusScale);
  }

  function handleHideFolder(event: MouseEvent, folderName: string) {
    event.stopPropagation();
    actions.onSetTopicVisibility(folderName, false);
  }

  function handleShowFolder(event: MouseEvent, folderName: string) {
    event.stopPropagation();
    actions.onSetTopicVisibility(folderName, true);
  }
</script>

<div class="cr-drawer-header">
  <div class="flex items-center justify-between">
    <div class="flex items-center gap-3 min-w-0">
      <div class="w-14 h-14 shrink-0 border border-cr-accent/50 bg-cr-surface p-1.5 text-cr-accent">
        <SvgArtwork innerSvg={CENTER_ICON_SVG} />
      </div>
      <div class="min-w-0">
        <h2 class="m-0 font-cr-display text-lg font-bold tracking-[0.04em] text-cr-text leading-[1.25] truncate">
          {graphTitle}
        </h2>
        <div class="font-cr-mono text-[10.5px] text-cr-muted mt-0.5 truncate">
          {activePath || 'Vault Root (/)'}
        </div>
      </div>
    </div>
    <DrawerCloseButton onclick={actions.onCloseDrawer} />
  </div>
</div>

<div class="cr-drawer-body">
  <div class="grid grid-cols-2 gap-2.5">
    <div
      class="cr-chamfer-card p-3"
      style="--cr-card-border: rgba(var(--cr-mint-rgb), 0.45); --cr-card-bg: color-mix(in srgb, var(--cr-mint) 6%, var(--cr-bg-surface));"
    >
      <div class="font-cr-mono text-[10px] tracking-[0.12em] font-bold text-cr-mint">
        {ui.theme.labels.requiredLabel.toUpperCase()}
      </div>
      <div class="font-cr-display text-[26px] font-bold text-cr-text leading-[1.15] my-0.5">
        {Math.round(stats.reqPct * 100)}%
      </div>
      <div class="font-cr-mono text-[11px] text-cr-muted">{stats.reqDone}/{stats.reqTotal} DONE</div>
      <MiniProgressBar percent={stats.reqPct * 100} color="var(--cr-mint)" spacingClass="mt-2" />
    </div>
    <div
      class="cr-chamfer-card p-3"
      style="--cr-card-border: rgba(var(--cr-violet-rgb), 0.45); --cr-card-bg: color-mix(in srgb, var(--cr-violet) 6%, var(--cr-bg-surface));"
    >
      <div class="font-cr-mono text-[10px] tracking-[0.12em] font-bold text-cr-violet">
        {ui.theme.labels.optionalLabel.toUpperCase()}
      </div>
      <div class="font-cr-display text-[26px] font-bold text-cr-text leading-[1.15] my-0.5">
        {Math.round(stats.nicePct * 100)}%
      </div>
      <div class="font-cr-mono text-[11px] text-cr-muted">{stats.niceDone}/{stats.niceTotal} DONE</div>
      <MiniProgressBar percent={stats.nicePct * 100} color="var(--cr-violet)" spacingClass="mt-2" />
    </div>
  </div>

  <div class="flex flex-col gap-2">
    <div class="font-cr-mono text-[11px] text-cr-muted tracking-[0.12em] uppercase">
      TOP-LEVEL DOMAINS ({ui.data.topics.length})
    </div>

    {#if activeTopicRows.length === 0}
      <div class="text-xs text-cr-dim py-1.5 px-0.5">
        No visible domains in this folder. Restore a disabled domain below or select another folder.
      </div>
    {:else}
      {#each activeTopicRows as { topic, topicStats, statusTheme, frac, artSvg } (topic.id)}
        <div class="cr-chamfer-card cr-card-interactive p-px flex items-stretch">
          <button
            class="flex-1 min-w-0 py-[11px] px-3 bg-transparent border-0 shadow-none text-inherit text-left cursor-pointer h-auto flex items-center gap-3"
            type="button"
            onclick={() => handleJumpToTopic(topic)}
          >
            <div
              class="w-11 h-11 shrink-0 border border-cr-border bg-cr-drawer p-1"
              style="border-color: {statusTheme.border}; color: {statusTheme.art};"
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
                  <span class="font-cr-mono text-xs" style="color: {statusTheme.art};">{frac}</span>
                </div>
              </div>
              <MiniProgressBar percent={topicStats.totalPct * 100} color={statusTheme.bar} />
            </div>
          </button>

          {#if topic.folder}
            <button
              class="w-9 shrink-0 inline-flex items-center justify-center bg-cr-vis-btn border-0 border-l border-cr-border rounded-none shadow-none text-cr-dim cursor-pointer p-0 h-auto transition-[color,background-color] duration-150 hover:text-cr-danger hover:bg-cr-danger/14"
              type="button"
              title="Hide domain from graph"
              aria-label="Hide {topic.label}"
              onclick={event => handleHideFolder(event, topic.folder!)}
            >
              <svg
                viewBox="0 0 24 24"
                class="w-[15px] h-[15px] block"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </svg>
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
        <div
          class="flex items-stretch bg-cr-disabled-card border border-dashed border-cr-border rounded-cr-card opacity-[0.78] transition-[opacity,border-color] duration-150 hover:opacity-100 hover:border-cr-border-muted"
        >
          <div class="flex-1 min-w-0 py-[11px] px-3 flex items-center gap-3 cursor-default">
            <div class="w-11 h-11 shrink-0 border border-cr-border text-cr-dim bg-cr-deep p-1">
              <SvgArtwork innerSvg={artSvg} />
            </div>
            <div class="flex-1 min-w-0">
              <div class="flex items-center justify-between gap-2">
                <span class="font-cr-display text-[13.5px] font-bold tracking-[0.04em] uppercase text-cr-dim truncate">
                  {topic.label}
                </span>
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
            onclick={event => handleShowFolder(event, folderName)}
          >
            <svg
              viewBox="0 0 24 24"
              class="w-[15px] h-[15px] block"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </button>
        </div>
      {/each}
    </div>
  {/if}
</div>
