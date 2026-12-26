<script lang="ts">
  import { untrack } from 'svelte';

  import type { LinkedNoteGroup, LinkedNoteReference } from '../../../model/roadmap-types.ts';

  import EmptyStateBox from '../../components/EmptyStateBox.svelte';
  import OpenInObsidianButton from '../../components/OpenInObsidianButton.svelte';
  import type { PreviewLoadResult, RenderMarkdownOptions } from '../../state/types.ts';
  import { getSkillTreeContext } from '../../state/ui-context.ts';

  import LinkedNoteSwitcher from './LinkedNoteSwitcher.svelte';
  import NoteReferencesDisclosure from './NoteReferencesDisclosure.svelte';
  import {
    bindPreviewInternalLinks,
    clearHeadingHighlights,
    enforceReadOnlyPreview,
    highlightAndScrollToHeading,
  } from './note-preview-dom.ts';

  interface Props {
    linkedNotes: LinkedNoteGroup[];
    sourcePath: string;
    activeNotePath: string | null;
    highlightedHeading: string | null;
    reloadVersion: number;
    emptyMessage?: string;
    showReferences?: boolean;
    referencesLabel?: string;
    loadPreview: (options: {
      notePath: string;
      sourcePath: string;
      resolvedPath?: string;
    }) => Promise<PreviewLoadResult>;
    renderMarkdown: (options: RenderMarkdownOptions) => Promise<void>;
    onSelectNote: (notePath: string | null, heading?: string | null) => void;
    onSelectReference?: (group: LinkedNoteGroup, ref: LinkedNoteReference, index: number) => void;
    onOpenLink: (linkTarget: string, sourcePath: string, newLeaf: boolean) => void;
  }

  let {
    linkedNotes,
    sourcePath,
    activeNotePath,
    highlightedHeading,
    reloadVersion,
    emptyMessage = 'No linked notes found in this section.',
    showReferences = true,
    referencesLabel = 'REFERENCES',
    loadPreview,
    renderMarkdown,
    onSelectNote,
    onSelectReference,
    onOpenLink,
  }: Props = $props();

  const { ui } = getSkillTreeContext();

  let previewEl: HTMLElement | undefined = $state();
  let loadedFile = $state<{ basename: string; path: string } | null>(null);
  let hasMarkdown = $state(false);
  let isLoading = $state(true);
  let isReferencesOpen = $state(false);
  let renderVersion = $state(0);
  let scrollNonce = $state(0);
  let requestToken = 0;

  let selectedGroup = $derived.by(() => {
    if (linkedNotes.length === 0) return null;
    if (!activeNotePath) return linkedNotes[0];

    return (
      linkedNotes.find(
        note =>
          note.notePath === activeNotePath ||
          note.resolvedPath === activeNotePath ||
          note.noteName === activeNotePath,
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

  let selectedNoteName = $derived(
    selectedGroup ? (loadedFile ? loadedFile.basename : selectedGroup.noteName) : '',
  );
  let selectedNoteFilename = $derived(selectedNoteName ? `${selectedNoteName}.md` : '');
  let resolvedSourcePath = $derived(loadedFile ? loadedFile.path : sourcePath);
  let openTarget = $derived.by(() => {
    if (!selectedGroup) return '';
    const base = loadedFile ? loadedFile.path : selectedGroup.notePath;
    return highlightedHeading ? `${base}#${highlightedHeading}` : base;
  });

  $effect(() => {
    void selectedGroup?.notePath;
    untrack(() => {
      isReferencesOpen = false;
    });
  });

  $effect(() => {
    const group = selectedGroup;
    const container = previewEl;
    const currentSource = sourcePath;
    void reloadVersion;

    if (!group || !container) return;

    const token = ++requestToken;
    isLoading = true;
    loadedFile = null;
    hasMarkdown = false;
    container.replaceChildren();

    void (async () => {
      const { file, markdown } = await loadPreview({
        notePath: group.notePath,
        sourcePath: currentSource,
        resolvedPath: group.resolvedPath,
      });
      if (token !== requestToken) return;

      loadedFile = file;
      hasMarkdown = Boolean(markdown);
      isLoading = false;

      if (!markdown) return;

      const targetSource = file ? file.path : currentSource;
      await renderMarkdown({
        markdown,
        containerEl: container,
        sourcePath: targetSource,
      });
      if (token !== requestToken) return;

      enforceReadOnlyPreview(container);
      bindPreviewInternalLinks(container, targetSource, onOpenLink);
      renderVersion += 1;
    })();

    return () => {
      requestToken++;
    };
  });

  $effect(() => {
    const container = previewEl;
    const heading = highlightedHeading;
    const version = renderVersion;
    const nonce = scrollNonce;
    void version;
    void nonce;

    if (!container || !hasMarkdown) return;

    clearHeadingHighlights(container);
    if (heading) {
      highlightAndScrollToHeading(container, heading);
    }
  });

  function handleSelectCard(event: MouseEvent, group: LinkedNoteGroup) {
    if (event.metaKey || event.ctrlKey) {
      onOpenLink(group.notePath, resolvedSourcePath, true);
      return;
    }

    onSelectNote(group.notePath, null);
  }

  function handleSelectReference(ref: LinkedNoteReference, index: number) {
    if (!selectedGroup) return;

    if (onSelectReference) {
      onSelectReference(selectedGroup, ref, index);
      return;
    }

    onSelectNote(selectedGroup.notePath, ref.heading || null);
    scrollNonce += 1;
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

  <div class="cr-chamfer-card shrink-0 p-4 flex flex-col gap-3">
    <div class="flex items-center justify-between gap-2 border-b border-cr-border pb-2.5">
      <div class="flex items-center gap-2 min-w-0">
        <div class="font-cr-mono text-[11px] text-cr-accent truncate min-w-0">
          {selectedNoteFilename}
        </div>
        {#if selectedGroup.needsReview}
          <span class="cr-badge-rev shrink-0">{ui.theme.labels.reviewTag}</span>
        {/if}
      </div>
      <OpenInObsidianButton
        label="OPEN NOTE"
        targetLabel={selectedNoteName}
        onclick={event =>
          onOpenLink(openTarget, resolvedSourcePath, event.metaKey || event.ctrlKey)}
      />
    </div>

    {#if showReferences && selectedGroup.references.length > 0}
      <NoteReferencesDisclosure
        references={selectedGroup.references}
        label={referencesLabel}
        {highlightedHeading}
        isOpen={isReferencesOpen}
        onToggle={() => {
          isReferencesOpen = !isReferencesOpen;
        }}
        onSelectReference={handleSelectReference}
      />
    {/if}

    <div
      bind:this={previewEl}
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
{/if}
