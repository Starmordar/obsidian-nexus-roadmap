import { untrack } from 'svelte';
import type { Attachment } from 'svelte/attachments';

import type { PreviewLoadResult, RenderMarkdownOptions } from '../../state/types.ts';

import {
  bindPreviewInternalLinks,
  clearHeadingHighlights,
  enforceReadOnlyPreview,
  highlightAndScrollToHeading,
} from './note-preview-dom.ts';

interface NotePreviewAttachmentOptions {
  notePath: string;
  sourcePath: string;
  resolvedPath?: string;
  reloadVersion: number;
  loadPreview: (options: {
    notePath: string;
    sourcePath: string;
    resolvedPath?: string;
  }) => Promise<PreviewLoadResult>;
  renderMarkdown: (options: RenderMarkdownOptions) => Promise<void>;
  onOpenLink: (linkTarget: string, sourcePath: string, newLeaf: boolean) => void;
  onDisposePreview?: () => void;
  onStartLoading: () => void;
  onLoaded: (result: {
    file: { basename: string; path: string } | null;
    hasMarkdown: boolean;
  }) => void;
  onRendered: () => void;
}

interface HeadingHighlightAttachmentOptions {
  heading: string | null;
  hasMarkdown: boolean;
  renderVersion: number;
  scrollNonce: number;
}

/**
 * Svelte 5 attachment loading and rendering a read-only Markdown note preview
 * into an isolated staging node before committing, with automatic cancellation
 * and preview Component disposal on dependency change or unmount.
 */
function notePreviewContent({
  notePath,
  sourcePath,
  resolvedPath,
  reloadVersion,
  loadPreview,
  renderMarkdown,
  onOpenLink,
  onDisposePreview,
  onStartLoading,
  onLoaded,
  onRendered,
}: NotePreviewAttachmentOptions): Attachment<HTMLElement> {
  return container => {
    void reloadVersion;
    let isCancelled = false;

    untrack(() => onStartLoading());
    container.replaceChildren();

    void (async () => {
      try {
        const { file, markdown } = await loadPreview({
          notePath,
          sourcePath,
          resolvedPath,
        });
        if (isCancelled) return;

        const hasMarkdown = Boolean(markdown);
        onLoaded({ file, hasMarkdown });
        if (!hasMarkdown) {
          onDisposePreview?.();
          return;
        }

        const targetSource = file ? file.path : sourcePath;
        const stagingEl = container.cloneNode(false) as HTMLElement;
        await renderMarkdown({
          markdown,
          containerEl: stagingEl,
          sourcePath: targetSource,
        });
        if (isCancelled) return;

        enforceReadOnlyPreview(stagingEl);
        bindPreviewInternalLinks(stagingEl, targetSource, onOpenLink);
        container.replaceChildren(...stagingEl.childNodes);
        onRendered();
      } catch {
        if (isCancelled) return;
        onDisposePreview?.();
        onLoaded({ file: null, hasMarkdown: false });
      }
    })();

    return () => {
      isCancelled = true;
      onDisposePreview?.();
    };
  };
}

/**
 * Svelte 5 attachment highlighting and scrolling to a matched heading inside
 * the rendered Markdown preview independently of preview reload cycles.
 */
function noteHeadingHighlight({
  heading,
  hasMarkdown,
  renderVersion,
  scrollNonce,
}: HeadingHighlightAttachmentOptions): Attachment<HTMLElement> {
  return container => {
    void renderVersion;
    void scrollNonce;

    if (!hasMarkdown) return;

    clearHeadingHighlights(container);
    if (!heading) return;

    return highlightAndScrollToHeading(container, heading);
  };
}

export { noteHeadingHighlight, notePreviewContent };
export type { HeadingHighlightAttachmentOptions, NotePreviewAttachmentOptions };
