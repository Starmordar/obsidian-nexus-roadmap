<script lang="ts">
  import { CAMERA_CONFIG } from '../../../config/layout-config.ts';
  import { SIDE_QUESTS_ICON_SVG } from '../../../config/topic-icons.ts';
  import type { SideQuest } from '../../../model/roadmap-types.ts';
  import { normalizeBasePathKey } from '../../../model/topic-visibility.ts';

  import DrawerCloseButton from '../../components/DrawerCloseButton.svelte';
  import EmptyStateBox from '../../components/EmptyStateBox.svelte';
  import SvgArtwork from '../../components/SvgArtwork.svelte';
  import { getSkillTreeContext } from '../../state/ui-context.ts';

  const { ui, actions } = getSkillTreeContext();

  let sideQuests = $derived(ui.data.sideQuests);

  let activeQuestRows = $derived(
    sideQuests
      .filter(quest => quest.lifecycle !== 'completed')
      .map(quest => ({
        quest,
        accentColor: getQuestAccentColor(quest),
        elementSvg: ui.theme.shapes.buildFallbackBadgeSvg(quest.label),
        badgeLabel: getQuestBadgeLabel(quest),
      })),
  );

  let completedQuestRows = $derived(
    sideQuests
      .filter(quest => quest.lifecycle === 'completed')
      .map(quest => ({
        quest,
        accentColor: getQuestAccentColor(quest),
        elementSvg: ui.theme.shapes.buildFallbackBadgeSvg(quest.label),
        badgeLabel: getQuestBadgeLabel(quest),
      })),
  );

  let sideQuestsPath = $derived.by(() => {
    const activePath = normalizeBasePathKey(ui.settings.roadmapBasePath);
    const questsFolder = ui.settings.sideQuestsFolder.trim().replace(/^\/+|\/+$/g, '');

    return [activePath, questsFolder].filter(Boolean).join('/') || 'Vault Root (/)';
  });

  function getQuestAccentColor(quest: SideQuest): string {
    const { quest: questColors } = ui.theme.palette;
    if (quest.needsReview) return questColors.reviewAccent;
    if (quest.lifecycle === 'completed') return questColors.completedAccent;

    return questColors.activeAccent;
  }

  function getQuestBadgeLabel(quest: SideQuest): string {
    if (quest.lifecycle === 'completed') {
      return ui.theme.labels.doneQuestTag.replace(/^[★☆✦✧]\s*/, '').trim() || 'DONE';
    }
    if (quest.lifecycle === 'new') return `◇ ${ui.theme.labels.newQuestTag}`;
    if (quest.lifecycle === 'freeform') return `${quest.linkedNotes.length} NOTES`;

    return `${quest.done}/${quest.total}`;
  }

  function handleJumpToQuest(quest: SideQuest) {
    actions.onSelectTarget({ type: 'quest', id: quest.id }, { resetTab: true });
    actions.onFocusNode(quest.x, quest.y, CAMERA_CONFIG.questFocusScale);
  }
</script>

<div class="cr-drawer-header">
  <div class="flex items-center justify-between">
    <button class="cr-back-btn" type="button" onclick={actions.onSelectCore}>
      ← CORE
    </button>
    <DrawerCloseButton onclick={actions.onCloseDrawer} />
  </div>

  <div class="flex items-center gap-3 min-w-0">
    <div class="w-14 h-14 shrink-0 border border-cr-accent/50 bg-cr-surface p-1.5 text-cr-accent">
      <SvgArtwork innerSvg={SIDE_QUESTS_ICON_SVG} />
    </div>
    <div class="min-w-0">
      <h2 class="m-0 font-cr-display text-lg font-bold tracking-[0.04em] text-cr-text leading-[1.25] truncate">
        SIDE QUESTS LOG
      </h2>
      <div class="font-cr-mono text-[10.5px] text-cr-muted mt-0.5 truncate">{sideQuestsPath}</div>
    </div>
  </div>
</div>

<div class="cr-drawer-body">
  {#if sideQuests.length === 0}
    <EmptyStateBox title="NO SIDE QUESTS DETECTED YET">
      <p class="text-xs text-cr-muted mt-1.5 mb-0 leading-[1.5]">
        Create <code>{ui.settings.sideQuestsFolder}/{ui.settings.roadmapFilename}</code> with
        <code>### Quest Title</code> sections and checkboxes (no note links required), or add quest
        subfolders inside <code>{ui.settings.sideQuestsFolder}/</code>.
      </p>
    </EmptyStateBox>
  {:else}
    <div class="flex flex-col gap-2">
      <div class="font-cr-mono text-[11px] text-cr-accent tracking-[0.12em] uppercase">
        ACTIVE QUESTS ({activeQuestRows.length})
      </div>
      {#if activeQuestRows.length === 0}
        <div class="text-xs text-cr-dim py-1.5 px-0.5">No active side quests.</div>
      {:else}
        {#each activeQuestRows as { quest, accentColor, elementSvg, badgeLabel } (quest.id)}
          <button
            class="cr-chamfer-card cr-card-btn flex! items-center gap-3"
            type="button"
            onclick={() => handleJumpToQuest(quest)}
          >
            <div class="w-9 h-9 shrink-0" style="color: {accentColor};">
              <SvgArtwork innerSvg={elementSvg} viewBox="10 10 80 80" />
            </div>
            <div class="flex items-center justify-between gap-2 flex-1 min-w-0">
              <span class="font-semibold text-[13.5px] text-cr-text truncate">{quest.label}</span>
              <div class="flex items-center gap-1.5 shrink-0">
                {#if quest.needsReview}
                  <span class="cr-badge-rev">{ui.theme.labels.reviewTag}</span>
                {/if}
                <span class="py-0.5 px-1.5 font-cr-mono text-[10px] border border-cr-border text-cr-accent">
                  {badgeLabel}
                </span>
              </div>
            </div>
          </button>
        {/each}
      {/if}
    </div>

    <div class="flex flex-col gap-2">
      <div class="font-cr-mono text-[11px] text-cr-mint tracking-[0.12em] uppercase">
        COMPLETED ({completedQuestRows.length})
      </div>
      {#if completedQuestRows.length === 0}
        <div class="text-xs text-cr-dim py-1.5 px-0.5">No completed side quests yet.</div>
      {:else}
        {#each completedQuestRows as { quest, accentColor, elementSvg, badgeLabel } (quest.id)}
          <button
            class="cr-chamfer-card cr-card-btn flex! items-center gap-3"
            type="button"
            onclick={() => handleJumpToQuest(quest)}
          >
            <div class="w-9 h-9 shrink-0" style="color: {accentColor};">
              <SvgArtwork innerSvg={elementSvg} viewBox="10 10 80 80" />
            </div>
            <div class="flex items-center justify-between gap-2 flex-1 min-w-0">
              <span class="font-semibold text-[13.5px] text-cr-text truncate">{quest.label}</span>
              <div class="flex items-center gap-1.5 shrink-0">
                {#if quest.needsReview}
                  <span class="cr-badge-rev">{ui.theme.labels.reviewTag}</span>
                {/if}
                <span class="py-0.5 px-1.5 font-cr-mono text-[10px] font-bold bg-cr-mint/12 border border-cr-mint/55 text-cr-mint">
                  {badgeLabel}
                </span>
              </div>
            </div>
          </button>
        {/each}
      {/if}
    </div>
  {/if}
</div>
