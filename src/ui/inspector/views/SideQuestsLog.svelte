<script lang="ts">
  import { SIDE_QUESTS_ICON_SVG } from '../../../config/topic-icons.ts';
  import type { SideQuest } from '../../../model/roadmap-types.ts';
  import { normalizeBasePathKey } from '../../../model/topic-visibility.ts';

  import EmptyStateBox from '../../shared/EmptyStateBox.svelte';
  import SvgArtwork from '../../shared/SvgArtwork.svelte';
  import { getSkillTreeContext } from '../../state/ui-context.ts';
  import DrawerCloseButton from '../DrawerCloseButton.svelte';

  interface QuestRow {
    quest: SideQuest;
    accentColor: string;
    elementSvg: string;
    badgeLabel: string;
  }

  const { ui, controller } = getSkillTreeContext();

  let sideQuests = $derived(ui.data.sideQuests);
  let activeQuestRows = $derived(
    sideQuests.filter(quest => quest.lifecycle !== 'completed').map(buildQuestRow),
  );
  let completedQuestRows = $derived(
    sideQuests.filter(quest => quest.lifecycle === 'completed').map(buildQuestRow),
  );

  let sideQuestsPath = $derived.by(() => {
    const activePath = normalizeBasePathKey(ui.settings.roadmapBasePath);
    const questsFolder = ui.settings.sideQuestsFolder.trim().replace(/^\/+|\/+$/g, '');

    return [activePath, questsFolder].filter(Boolean).join('/') || 'Vault Root (/)';
  });

  function buildQuestRow(quest: SideQuest): QuestRow {
    const { quest: questColors } = ui.theme.palette;
    const accentColor = quest.needsReview
      ? questColors.reviewAccent
      : quest.lifecycle === 'completed'
        ? questColors.completedAccent
        : questColors.activeAccent;

    const badgeLabel =
      quest.lifecycle === 'completed'
        ? ui.theme.labels.doneQuestTag.replace(/^[★☆✦✧]\s*/, '').trim() || 'DONE'
        : quest.lifecycle === 'new'
          ? `◇ ${ui.theme.labels.newQuestTag}`
          : quest.lifecycle === 'freeform'
            ? `${quest.linkedNotes.length} NOTES`
            : `${quest.done}/${quest.total}`;

    return {
      quest,
      accentColor,
      elementSvg: ui.theme.shapes.buildFallbackBadgeSvg(quest.label),
      badgeLabel,
    };
  }
</script>

{#snippet questGroup(
  title: string,
  titleClass: string,
  rows: QuestRow[],
  emptyText: string,
  isCompleted: boolean,
)}
  <div class="flex flex-col gap-2">
    <div class={['font-cr-mono text-[11px] tracking-[0.12em] uppercase', titleClass]}>
      {title} ({rows.length})
    </div>
    {#if rows.length === 0}
      <div class="text-xs text-cr-dim py-1.5 px-0.5">{emptyText}</div>
    {:else}
      {#each rows as { quest, accentColor, elementSvg, badgeLabel } (quest.id)}
        <button
          class="cr-chamfer-card cr-card-btn flex! items-center gap-3"
          type="button"
          onclick={() => controller.jumpToQuest(quest.id)}
        >
          <div class="cr-quest-icon w-9 h-9 shrink-0" style:--cr-tone={accentColor}>
            <SvgArtwork innerSvg={elementSvg} viewBox="10 10 80 80" />
          </div>
          <div class="flex items-center justify-between gap-2 flex-1 min-w-0">
            <span class="font-semibold text-[13.5px] text-cr-text truncate">{quest.label}</span>
            <div class="flex items-center gap-1.5 shrink-0">
              {#if quest.needsReview}
                <span class="cr-badge-rev">{ui.theme.labels.reviewTag}</span>
              {/if}
              <span
                class={[
                  'py-0.5 px-1.5 font-cr-mono text-[10px] border',
                  isCompleted
                    ? 'font-bold bg-cr-mint/12 border-cr-mint/55 text-cr-mint'
                    : 'border-cr-border text-cr-accent',
                ]}
              >
                {badgeLabel}
              </span>
            </div>
          </div>
        </button>
      {/each}
    {/if}
  </div>
{/snippet}

<div class="cr-drawer-header">
  <div class="flex items-center justify-between">
    <button class="cr-back-btn" type="button" onclick={() => controller.selectCore()}>← CORE</button>
    <DrawerCloseButton />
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
    {@render questGroup('ACTIVE QUESTS', 'text-cr-accent', activeQuestRows, 'No active side quests.', false)}
    {@render questGroup('COMPLETED', 'text-cr-mint', completedQuestRows, 'No completed side quests yet.', true)}
  {/if}
</div>

<style>
  .cr-quest-icon {
    color: var(--cr-tone);
  }
</style>
