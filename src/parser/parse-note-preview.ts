import type { NotePreviewSection } from '../model/roadmap-types.ts';

/**
 * Strips optional YAML frontmatter and splits a Markdown note into heading-delimited
 * blocks so the inspector can render read-only previews and jump to `#Heading` targets.
 */
function parseNotePreviewSections(
  markdown: string,
  fallbackTitle: string,
): NotePreviewSection[] {
  const content = stripYamlFrontmatter(String(markdown || '').replace(/\r\n/g, '\n'));
  const lines = content.split('\n');
  const blocks: NotePreviewSection[] = [];

  let currentHeading = fallbackTitle;
  let currentLevel = 1;
  let buffer: string[] = [];
  let inCodeFence = false;

  function flushBlock() {
    const body = buffer.join('\n').trim();
    if (body || blocks.length > 0) {
      blocks.push({ heading: currentHeading, level: currentLevel, body });
    }
    buffer = [];
  }

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inCodeFence = !inCodeFence;
      buffer.push(line);
      continue;
    }

    if (!inCodeFence) {
      const headingMatch = line.match(/^(#{1,6})\s+(.+)$/);
      if (headingMatch) {
        if (buffer.join('\n').trim().length > 0 || blocks.length > 0) {
          flushBlock();
        }
        currentLevel = headingMatch[1].length;
        currentHeading = headingMatch[2].trim();
        buffer = [];
        continue;
      }
    }

    buffer.push(line);
  }

  flushBlock();

  return blocks.filter(block => Boolean(block.heading || block.body));
}

function stripYamlFrontmatter(content: string): string {
  const normalized = String(content || '').replace(/\r\n/g, '\n');
  if (!normalized.startsWith('---\n')) return normalized;

  const endIdx = normalized.indexOf('\n---', 4);
  if (endIdx === -1) return normalized;

  const afterFence = normalized.slice(endIdx + 4);
  if (afterFence.length > 0 && !afterFence.startsWith('\n')) return normalized;

  return afterFence.replace(/^\n/, '');
}

export { parseNotePreviewSections, stripYamlFrontmatter };
