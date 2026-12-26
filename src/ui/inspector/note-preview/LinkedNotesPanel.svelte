<script lang="ts">
  import type { LinkedNoteGroup, LinkedNoteReference } from '../../../model/roadmap-types.ts';

  import EmptyStateBox from '../../shared/EmptyStateBox.svelte';
  import { getSkillTreeContext } from '../../state/ui-context.ts';

  import LinkedNoteSwitcher from './LinkedNoteSwitcher.svelte';
  import NotePreviewCard from './NotePreviewCard.svelte';

  interface Props {
    linkedNotes: LinkedNoteGroup[];
    sourcePath: string;
    emptyMessage?: string;
    showReferences?: boolean;
    referencesLabel?: string;
    onSelectReference?: (group: LinkedNoteGroup, ref: LinkedNoteReference, index: number) => void;
  }

  let {
    linkedNotes,
    sourcePath,
    emptyMessage = 'No linked notes found in this section.',
    showReferences = true,
    referencesLabel = 'REFERENCES',
    onSelectReference,
  }: Props = $props();

  const { ui, controller, host } = getSkillTreeContext();

  let selectedGroup = $derived.by(() => {
    if (linkedNotes.length === 0) return null;
    const active = ui.activeNotePath;
    if (!active) return linkedNotes[0];

    return (
      linkedNotes.find(
        note =>
          note.notePath === active ||
          note.resolvedPath === active ||
          note.noteName === active,
      ) ?? linkedNotes[0]
    );
  });

  let noteRows = $derived(
    linkedNotes.map(group => {
      const refCount = showReferences ? group.references.length : 0;
      return {
        group,
        isSelected: group.notePath === selectedGroup?.notePath,
        refCount,
        refLabel: `${refCount} ${refCount === 1 ? 'REF' : 'REFS'}`,
      };
    }),
  );

  function handleSelectCard(event: MouseEvent, group: LinkedNoteGroup) {
    if (event.metaKey || event.ctrlKey) {
      host.onOpenLink(group.notePath, sourcePath, true);
      return;
    }

    controller.selectPreviewNote(group.notePath, null);
  }
</script>

{#if linkedNotes.length === 0 || !selectedGroup}
  <EmptyStateBox>
    <p class="text-xs text-cr-muted mt-1.5 mb-0 leading-[1.5]">{emptyMessage}</p>
  </EmptyStateBox>
{:else}
  {#if noteRows.length > 1}
    <LinkedNoteSwitcher
      rows={noteRows}
      reviewTag={ui.theme.labels.reviewTag}
      onSelect={handleSelectCard}
    />
  {/if}

  <NotePreviewCard
    group={selectedGroup}
    {sourcePath}
    {showReferences}
    {referencesLabel}
    {onSelectReference}
  />
{/if}
