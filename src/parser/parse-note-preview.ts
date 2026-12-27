import type { Tokens } from 'marked';

import type { NotePreviewSection } from '../model/roadmap-types.ts';

import { lexMarkdownBlocks, stripYamlFrontmatter } from './marked-utils.ts';

/**
 * Strips optional YAML frontmatter and splits a Markdown note into heading-delimited
 * blocks via marked's lexer so code fences (```, ~~~, indented) and blockquotes
 * containing `#` never split headings prematurely.
 */
function parseNotePreviewSections(
  markdown: string,
  fallbackTitle: string,
): NotePreviewSection[] {
  const tokens = lexMarkdownBlocks(markdown);
  const blocks: NotePreviewSection[] = [];

  let currentHeading = fallbackTitle;
  let currentLevel = 1;
  let buffer: string[] = [];

  function flushBlock() {
    const body = buffer.join('').trim();
    if (body || blocks.length > 0) {
      blocks.push({ heading: currentHeading, level: currentLevel, body });
    }
    buffer = [];
  }

  for (const token of tokens) {
    if (token.type === 'heading') {
      const headingToken = token as Tokens.Heading;
      if (buffer.join('').trim().length > 0 || blocks.length > 0) {
        flushBlock();
      }
      currentLevel = headingToken.depth;
      currentHeading = headingToken.text.trim();
      buffer = [];
      continue;
    }

    buffer.push(token.raw);
  }

  flushBlock();

  return blocks.filter(block => Boolean(block.heading || block.body));
}

export { parseNotePreviewSections, stripYamlFrontmatter };
