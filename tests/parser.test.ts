import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { getSectionStats } from '../src/model/get-roadmap-stats.ts';
import {
  parseNotePreviewSections,
  parseObsidianBullet,
  parseRoadmapMarkdown,
  slugify,
} from '../src/parser/index.ts';

describe('parseObsidianBullet', () => {
  it('parses simple checkboxes, ignores empty ones, and handles dense bullets with wikilinks', () => {
    const simple = parseObsidianBullet('- [x] JWT');
    assert.deepEqual(
      { done: simple?.done, title: simple?.title, isDense: simple?.isDense, links: simple?.links.length },
      { done: true, title: 'JWT', isDense: false, links: 0 },
    );
    assert.equal(parseObsidianBullet('- [ ]   '), null);
    assert.equal(parseObsidianBullet('not a checkbox'), null);

    const dense = parseObsidianBullet(
      '- [x] *(Part A)* HTTP contract & retry storms: `429 Too Many Requests` vs `503`, `Retry-After` → [[API Rate Limiting#HTTP Contract]] · [[API Rate Limiting#Status Codes|Status Codes]]',
    );
    assert.ok(dense);
    assert.equal(dense.partTag, 'Part A');
    assert.equal(dense.title, 'HTTP contract & retry storms');
    assert.equal(dense.isDense, true);
    assert.equal(dense.links.length, 2);
    assert.equal(dense.links[1].alias, 'Status Codes');
    assert.ok(!dense.details.includes('→') && !dense.details.includes('·'));
  });

  it('handles inline wikilinks, code-span wikilinks, escaped brackets, and nested bold code colons', () => {
    const inline = parseObsidianBullet(
      '- [ ] Personal workflow story for interviews: which tools you use *(framework drafted in [[Daily Dev#Personal workflow]]; skipped)*',
    );
    assert.ok(inline && inline.links.length === 1 && inline.links[0].noteName === 'Daily Dev');
    assert.ok(!inline.details.includes('[['));

    const codeSafe = parseObsidianBullet(
      '- [x] **Use `k: v` carefully** with `[[literal]]` and \\[[escaped]] safely without splitting: real details suffix → [[Parser#Heading *(Awareness)*]]',
    );
    assert.ok(codeSafe);
    assert.equal(codeSafe.links.length, 1);
    assert.equal(codeSafe.links[0].heading, 'Heading (Awareness)');
    assert.equal(codeSafe.links[0].linkTarget, 'Parser#Heading *(Awareness)*');
    assert.equal(slugify(codeSafe.links[0].heading), slugify('Heading *(Awareness)*'));
    assert.equal(codeSafe.title, '**Use `k: v` carefully** with `[[literal]]` and \\[[escaped]] safely without splitting');
    assert.equal(codeSafe.details, 'real details suffix');
  });
});

describe('parseRoadmapMarkdown', () => {
  it('parses priority tags, lazy post-blockquote tags, deduplicated links, and (Review)/(RR) flags', () => {
    const markdown = [
      '---',
      'tags: [roadmap]',
      '---',
      '### API Rate Limit #required',
      '- [x] *(Part A)* HTTP contract: details → [[API Rate Limiting#HTTP Contract]]',
      '- [x] *(Part B)* Concurrency → [[API Rate Limiting#Concurrency]]',
      '- [ ] Placement → [[API Rate Limiting in Production#Placement]]',
      '### ECS (Review)',
      '> Demand: [[Skills demand#AWS]]',
      '#nice_to_have',
      '- [x] Capacity Providers → [[(RR) Amazon ECS#Capacity Providers]]',
      '- [ ] Networking',
      '## 15. System Design Questions #must',
      '- [ ] ',
    ].join('\n');

    const sections = parseRoadmapMarkdown({ markdown, topicId: 'topic-api', sourcePath: 'API/- Roadmap.md' });
    assert.equal(sections.length, 3);
    assert.equal(sections[0].priority, 'required');
    assert.equal(sections[0].linkedNotes.length, 2);
    assert.equal(sections[0].linkedNotes[0].references.length, 2);
    assert.equal(sections[1].priority, 'nice_to_have');
    assert.equal(sections[1].needsReview, true);
    assert.equal(getSectionStats(sections[2]).isEmpty, true);
  });

  it('handles tilde/4-backtick/indented code, blockquotes, nested & loose task lists', () => {
    const markdown = [
      '### Core Mechanics #must',
      '~~~md',
      '### Fake Heading Inside Tilde Fence',
      '- [x] Fake task inside tilde fence',
      '~~~',
      '````md',
      '## Fake Heading Inside 4-Backtick Fence',
      '````',
      '    ### Indented code block heading',
      '> ## Quoted heading',
      '> - [x] Quoted task',
      '- [x] Parent task',
      '  - [ ] Nested sub-task',
      '',
      '* [x] Loose list task',
    ].join('\n');

    const sections = parseRoadmapMarkdown({ markdown, topicId: 'topic-edge', sourcePath: 'Edge/- Roadmap.md' });
    assert.equal(sections.length, 1);
    assert.deepEqual(
      sections[0].items.map(item => ({ done: item.done, title: item.title })),
      [
        { done: true, title: 'Parent task' },
        { done: false, title: 'Nested sub-task' },
        { done: true, title: 'Loose list task' },
      ],
    );
  });

  it('parses the real API Design/- Roadmap.md in the vault if present', t => {
    const vaultBase = process.env.TEST_VAULT_PATH?.trim();
    if (!vaultBase) return t.skip('TEST_VAULT_PATH is not configured');

    const realPath = join(vaultBase, 'API Design', '- Roadmap.md');
    if (!existsSync(realPath)) return t.skip('API Design/- Roadmap.md not present');

    const sections = parseRoadmapMarkdown({
      markdown: readFileSync(realPath, 'utf8'),
      topicId: 'topic-api',
      sourcePath: realPath,
    });
    assert.equal(sections.length, 3);
    assert.equal(sections[0].priority, 'required');
    assert.equal(sections[2].priority, 'nice_to_have');
  });
});

describe('parseNotePreviewSections', () => {
  it('strips YAML frontmatter and ignores headings inside fenced, tilde, and indented code blocks', () => {
    const markdown =
      '---\ntags: [test]\n---\n# Main Title\nIntro line\n## First Section\n~~~bash\n# not a heading\n~~~\n### Sub Heading\n```ts\n// ## also not a heading\n```';
    const sections = parseNotePreviewSections(markdown, 'Fallback');
    assert.deepEqual(sections.map(s => s.heading), ['Main Title', 'First Section', 'Sub Heading']);
    assert.ok(sections[1].body.includes('# not a heading'));
    assert.ok(sections[2].body.includes('## also not a heading'));
  });
});
