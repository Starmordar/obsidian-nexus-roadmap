<script lang="ts">
  import { HEADING_SCROLL_DELAY_MS } from '../../../config/layout-config.ts';
  import type { LinkedNoteGroup } from '../../../model/roadmap-types.ts';
  import { slugify } from '../../../parser/parse-wikilink.ts';

  import EmptyStateBox from '../../components/EmptyStateBox.svelte';
  import type { PreviewLoadResult, RenderMarkdownOptions } from '../../state/types.ts';

  interface Props {
    linkedNotes: LinkedNoteGroup[];
    sourcePath: string;
    activeNotePath: string | null;
    highlightedHeading: string | null;
    reloadVersion: number;
    emptyMessage?: string;
    showReferences?: boolean;
    loadPreview: (options: {
      notePath: string;
      sourcePath: string;
      resolvedPath?: string;
    }) => Promise<PreviewLoadResult>;
    renderMarkdown: (options: RenderMarkdownOptions) => Promise<void>;
    onSelectNote: (notePath: string | null, heading?: string | null) => void;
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
    loadPreview,
    renderMarkdown,
    onSelectNote,
    onOpenLink,
  }: Props = $props();

  let previewEl: HTMLElement | undefined = $state();
  let loadedFile = $state<{ basename: string; path: string } | null>(null);
  let hasMarkdown = $state(false);
  let isLoading = $state(true);
  let requestToken = 0;

  let selectedGroup = $derived.by(() => {
    if (linkedNotes.length === 0) return null;
    if (activeNotePath) {
      const matched = linkedNotes.find(
        note =>
          note.notePath === activeNotePath ||
          note.resolvedPath === activeNotePath ||
          note.noteName === activeNotePath,
      );
      if (matched) return matched;
    }

    return linkedNotes[0];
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

  let resolvedSourcePath = $derived(loadedFile ? loadedFile.path : sourcePath);

  let openTarget = $derived.by(() => {
    if (!selectedGroup) return '';
    if (loadedFile) {
      return `${loadedFile.path}${highlightedHeading ? `#${highlightedHeading}` : ''}`;
    }

    return highlightedHeading
      ? `${selectedGroup.notePath}#${highlightedHeading}`
      : selectedGroup.notePath;
  });

  $effect(() => {
    const group = selectedGroup;
    const container = previewEl;
    const heading = highlightedHeading;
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
      bindPreviewInternalLinks(container, targetSource);

      if (heading) {
        highlightAndScrollToHeading(container, heading);
      }
    })();

    return () => {
      requestToken++;
    };
  });

  function enforceReadOnlyPreview(container: HTMLElement) {
    container
      .querySelectorAll<HTMLInputElement>('input[type="checkbox"]')
      .forEach(checkbox => {
        checkbox.disabled = true;
        checkbox.tabIndex = -1;
      });
  }

  function bindPreviewInternalLinks(container: HTMLElement, targetSource: string) {
    container.querySelectorAll<HTMLAnchorElement>('a.internal-link').forEach(link => {
      link.addEventListener('click', event => {
        const href = link.getAttribute('data-href') || link.getAttribute('href') || '';
        if (!href) return;

        event.preventDefault();
        onOpenLink(href, targetSource, event.metaKey || event.ctrlKey);
      });
    });
  }

  function highlightAndScrollToHeading(container: HTMLElement, heading: string) {
    const targetSlug = slugify(heading);
    if (!targetSlug) return;

    const headings = container.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6');
    let matched: HTMLElement | null = null;
    for (const headingEl of headings) {
      const rawText = headingEl.dataset.heading || headingEl.textContent || '';
      if (slugify(rawText) === targetSlug) {
        matched = headingEl;
        break;
      }
    }

    if (!matched) return;
    matched.classList.add('cr-note-heading-highlight');

    const hostWin = container.ownerDocument.defaultView ?? window;
    hostWin.setTimeout(() => {
      matched?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, HEADING_SCROLL_DELAY_MS);
  }

  function handleSelectCard(event: MouseEvent, group: LinkedNoteGroup) {
    if (event.metaKey || event.ctrlKey) {
      onOpenLink(group.notePath, resolvedSourcePath, true);
      return;
    }

    onSelectNote(group.notePath, null);
  }
</script>

{#if linkedNotes.length === 0 || !selectedGroup}
  <EmptyStateBox>
    <p class="text-xs text-cr-muted mt-1.5 mb-0 leading-[1.5]">{emptyMessage}</p>
  </EmptyStateBox>
{:else}
  <div class="flex flex-col gap-2">
    {#each noteRows as { group, isSelected, refCount, refLabel } (group.notePath)}
      <button
        class={[
          'cr-chamfer-card cr-card-btn',
          isSelected && 'border-cr-accent! bg-cr-surface-selected!',
        ]}
        type="button"
        onclick={event => handleSelectCard(event, group)}
      >
        <div class="flex items-center justify-between gap-2">
          <span class="font-cr-mono text-xs font-semibold text-cr-text truncate">
            📄 {group.noteName}
          </span>
          <div class="flex items-center gap-1.5 shrink-0">
            {#if group.needsReview}
              <span class="cr-badge-rev">REV</span>
            {/if}
            {#if refCount > 0}
              <span class="py-0.5 px-1.5 font-cr-mono text-[10px] bg-cr-drawer border border-cr-border text-cr-accent">
                {refLabel}
              </span>
            {/if}
          </div>
        </div>

        {#if refCount > 0}
          <div class="mt-2 pl-2.5 border-l border-cr-border flex flex-col gap-1">
            {#each group.references as ref, idx (`${ref.linkTarget}:${idx}`)}
              <div class={['flex items-center gap-1.5 text-[11px]', ref.done ? 'text-cr-text' : 'text-cr-muted']}>
                <span class={ref.done ? 'text-cr-mint' : 'text-cr-dim'}>
                  {ref.done ? '✓' : '○'}
                </span>
                <span class="truncate">{ref.heading || ref.alias || ref.itemTitle}</span>
              </div>
            {/each}
          </div>
        {/if}
      </button>
    {/each}
  </div>

  <div class="cr-chamfer-card p-4 flex flex-col gap-3">
    <div class="flex items-center justify-between gap-2 border-b border-cr-border pb-2.5">
      <div class="font-cr-mono text-[11px] text-cr-accent truncate min-w-0">
        {loadedFile ? loadedFile.basename : selectedGroup.noteName}.md
      </div>
      <button
        class="cr-open-obsidian-btn shrink-0"
        type="button"
        onclick={event =>
          onOpenLink(openTarget, resolvedSourcePath, event.metaKey || event.ctrlKey)}
      >
        OPEN IN OBSIDIAN ↗
      </button>
    </div>

    <div
      bind:this={previewEl}
      class={['cr-md-preview markdown-rendered', !isLoading && !hasMarkdown && 'hidden!']}
    ></div>

    {#if !isLoading && !hasMarkdown}
      <div class="cr-md-preview markdown-rendered">
        <p class="text-xs text-cr-muted mt-1.5 mb-0 leading-[1.5]">
          Note file not found in vault (or empty). Click <strong>OPEN IN OBSIDIAN ↗</strong> to locate it.
        </p>
      </div>
    {/if}
  </div>
{/if}
