<script lang="ts">
  import type { LinkedNoteGroup, LinkedNoteReference } from '../../../model/roadmap-types.ts';

  import OpenInObsidianButton from '../../shared/OpenInObsidianButton.svelte';
  import { getSkillTreeContext } from '../../state/ui-context.ts';

  import { noteHeadingHighlight, notePreviewContent } from './attach-note-preview.ts';
  import NoteReferencesDisclosure from './NoteReferencesDisclosure.svelte';

  interface Props {
    group: LinkedNoteGroup;
    sourcePath: string;
    showReferences: boolean;
    referencesLabel: string;
    onSelectReference?: (group: LinkedNoteGroup, ref: LinkedNoteReference, index: number) => void;
  }

  let { group, sourcePath, showReferences, referencesLabel, onSelectReference }: Props = $props();

  const { ui, controller, host } = getSkillTreeContext();

  let loadedFile = $state.raw<{ basename: string; path: string } | null>(null);
  let hasMarkdown = $state(false);
  let isLoading = $state(true);
  let renderVersion = $state(0);
  let scrollNonce = $state(0);
  let expandedRefsNotePath = $state<string | null>(null);

  let isReferencesOpen = $derived(expandedRefsNotePath === group.notePath);
  let selectedNoteName = $derived(loadedFile ? loadedFile.basename : group.noteName);
  let selectedNoteFilename = $derived(selectedNoteName ? `${selectedNoteName}.md` : '');
  let resolvedSourcePath = $derived(loadedFile ? loadedFile.path : sourcePath);
  let openTarget = $derived.by(() => {
    const base = loadedFile ? loadedFile.path : group.notePath;
    return ui.highlightedHeading ? `${base}#${ui.highlightedHeading}` : base;
  });

  function handleSelectReference(ref: LinkedNoteReference, index: number) {
    if (onSelectReference) {
      onSelectReference(group, ref, index);
      return;
    }

    controller.selectPreviewNote(group.notePath, ref.heading || null);
    scrollNonce += 1;
  }
</script>

<div class="cr-chamfer-card shrink-0 p-4 flex flex-col gap-3">
  <div class="flex items-center justify-between gap-2 border-b border-cr-border pb-2.5">
    <div class="flex items-center gap-2 min-w-0">
      <div class="font-cr-mono text-[11px] text-cr-accent truncate min-w-0">
        {selectedNoteFilename}
      </div>
      {#if group.needsReview}
        <span class="cr-badge-rev shrink-0">{ui.theme.labels.reviewTag}</span>
      {/if}
    </div>
    <OpenInObsidianButton
      label="OPEN NOTE"
      targetLabel={selectedNoteName}
      onclick={event =>
        host.onOpenLink(openTarget, resolvedSourcePath, event.metaKey || event.ctrlKey)}
    />
  </div>

  {#if showReferences && group.references.length > 0}
    <NoteReferencesDisclosure
      references={group.references}
      label={referencesLabel}
      highlightedHeading={ui.highlightedHeading}
      isOpen={isReferencesOpen}
      onToggle={() => {
        expandedRefsNotePath = isReferencesOpen ? null : group.notePath;
      }}
      onSelectReference={handleSelectReference}
    />
  {/if}

  <div
    {@attach notePreviewContent({
      notePath: group.notePath,
      sourcePath,
      resolvedPath: group.resolvedPath,
      reloadVersion: ui.reloadVersion,
      loadPreview: host.loadPreview,
      renderMarkdown: host.renderMarkdown,
      onOpenLink: host.onOpenLink,
      onDisposePreview: host.onDisposePreview,
      onStartLoading: () => {
        isLoading = true;
        loadedFile = null;
        hasMarkdown = false;
      },
      onLoaded: result => {
        loadedFile = result.file;
        hasMarkdown = result.hasMarkdown;
        isLoading = false;
      },
      onRendered: () => {
        renderVersion += 1;
      },
    })}
    {@attach noteHeadingHighlight({
      heading: ui.highlightedHeading,
      hasMarkdown,
      renderVersion,
      scrollNonce,
    })}
    class={['cr-md-preview markdown-rendered', !isLoading && !hasMarkdown && 'hidden!']}
  ></div>

  {#if !isLoading && !hasMarkdown}
    <div class="cr-md-preview markdown-rendered">
      <p class="text-xs text-cr-muted mt-1.5 mb-0 leading-[1.5]">
        Note file not found in vault (or empty). Click <strong>OPEN NOTE ↗</strong> to locate it.
      </p>
    </div>
  {/if}
</div>
