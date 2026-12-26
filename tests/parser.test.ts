import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import {
  collectReviewNotes,
  getOverallStats,
  getSectionStats,
  getTopicStats,
} from '../src/model/get-roadmap-stats.ts';
import { buildLinkedNotes, parseObsidianBullet } from '../src/parser/parse-bullet.ts';
import { parseNotePreviewSections } from '../src/parser/parse-note-preview.ts';
import { parseRoadmapMarkdown } from '../src/parser/parse-roadmap-markdown.ts';
import {
  computeQuestLifecycle,
  parseSideQuestChecklistMarkdown,
  parseSideQuestsRoadmapMarkdown,
} from '../src/parser/parse-side-quests-markdown.ts';

describe('parseObsidianBullet', () => {
  it('parses simple checkboxes cleanly', () => {
    const bullet = parseObsidianBullet('- [x] JWT');
    assert.ok(bullet);
    assert.equal(bullet.done, true);
    assert.equal(bullet.partTag, '');
    assert.equal(bullet.title, 'JWT');
    assert.equal(bullet.isDense, false);
    assert.equal(bullet.links.length, 0);
  });

  it("ignores empty checkboxes like '- [ ] '", () => {
    assert.equal(parseObsidianBullet('- [ ]   '), null);
    assert.equal(parseObsidianBullet('not a checkbox'), null);
  });

  it('parses AGENTS.md sample dense bullets with part tags and wikilinks', () => {
    const b1 = parseObsidianBullet(
      '- [x] *(Part A)* HTTP contract & retry storms: `429 Too Many Requests` vs `503 Service Unavailable`, `Retry-After` & rate-limit headers, exponential backoff + jitter, retry budgets → [[API Rate Limiting#HTTP Contract & Retry Storms]]',
    );
    assert.ok(b1);
    assert.equal(b1.done, true);
    assert.equal(b1.partTag, 'Part A');
    assert.equal(b1.title, 'HTTP contract & retry storms');
    assert.equal(b1.isDense, true);
    assert.ok(b1.details.includes('`429 Too Many Requests`'));
    assert.equal(b1.links.length, 1);
    assert.equal(b1.links[0].noteName, 'API Rate Limiting');
    assert.equal(b1.links[0].heading, 'HTTP Contract & Retry Storms');

    const b2 = parseObsidianBullet(
      '- [x] *(Part A · Awareness)* Adaptive concurrency & priority load shedding: high-level mental model (AIMD, shedding low-priority traffic first) → [[API Rate Limiting#Adaptive Concurrency & Priority Load Shedding *(Awareness)*]]',
    );
    assert.ok(b2);
    assert.equal(b2.partTag, 'Part A · Awareness');
    assert.equal(b2.title, 'Adaptive concurrency & priority load shedding');
    assert.equal(
      b2.links[0].heading,
      'Adaptive Concurrency & Priority Load Shedding *(Awareness)*',
    );
  });

  it('handles multiple trailing wikilinks separated by · or , and aliases', () => {
    const bullet = parseObsidianBullet(
      '- [x] *(Part B)* Microservice production mechanics: deadlines, cancellation & health checks → [[gRPC in Production#Deadlines, Propagation & Cancellation]] · [[gRPC in Production#Status Codes & Retry Discipline|Status Codes]]',
    );
    assert.ok(bullet);
    assert.equal(bullet.links.length, 2);
    assert.equal(bullet.links[0].noteName, 'gRPC in Production');
    assert.equal(bullet.links[0].heading, 'Deadlines, Propagation & Cancellation');
    assert.equal(bullet.links[1].noteName, 'gRPC in Production');
    assert.equal(bullet.links[1].heading, 'Status Codes & Retry Discipline');
    assert.equal(bullet.links[1].alias, 'Status Codes');
    assert.ok(!bullet.details.includes('→'));
    assert.ok(!bullet.details.includes('·'));
  });

  it('handles inline wikilinks inside prose', () => {
    const bullet = parseObsidianBullet(
      '- [ ] Personal workflow story for interviews: which tools you use *(framework drafted in [[Daily Dev Workflow and AI Efficiency#Personal workflow story for interviews]]; skipped in quiz)*',
    );
    assert.ok(bullet);
    assert.equal(bullet.done, false);
    assert.equal(bullet.links.length, 1);
    assert.equal(bullet.links[0].noteName, 'Daily Dev Workflow and AI Efficiency');
    assert.ok(bullet.details.includes('Personal workflow story for interviews'));
    assert.ok(!bullet.details.includes('[['));
  });
});

describe('parseRoadmapMarkdown', () => {
  it('parses AGENTS.md sample markdown with #required, #nice_to_have, deduplicated links, and (Review)', () => {
    const markdown = `
### API Rate Limit #required
- [x] *(Part A)* HTTP contract & retry storms: \`429 Too Many Requests\` vs \`503 Service Unavailable\`, \`Retry-After\` & rate-limit headers, exponential backoff + jitter, retry budgets → [[API Rate Limiting#HTTP Contract & Retry Storms]]
- [x] *(Part A · Awareness)* Adaptive concurrency & priority load shedding: high-level mental model (AIMD, shedding low-priority traffic first) → [[API Rate Limiting#Adaptive Concurrency & Priority Load Shedding *(Awareness)*]]
- [x] *(Part B)* Placement & defense in depth: Edge/CDN/WAF vs API Gateway/Reverse Proxy vs Application middleware — visibility, cost, and layering → [[API Rate Limiting in Production#Placement & Defense in Depth]]

### ECS (Review)
#nice_to_have
- [x] Capacity Providers → [[(RR) Amazon ECS#Capacity Providers]]
- [ ] Networking
`;
    const sections = parseRoadmapMarkdown({
      markdown,
      topicId: 'topic-api',
      sourcePath: 'API Design/- Roadmap.md',
    });
    assert.equal(sections.length, 2);

    const rateLimit = sections[0];
    assert.equal(rateLimit.label, 'API Rate Limit');
    assert.equal(rateLimit.priority, 'required');
    assert.equal(rateLimit.items.length, 3);
    assert.equal(rateLimit.linkedNotes.length, 2);
    assert.equal(rateLimit.linkedNotes[0].noteName, 'API Rate Limiting');
    assert.equal(rateLimit.linkedNotes[0].references.length, 2);
    assert.equal(rateLimit.needsReview, false);

    const ecs = sections[1];
    assert.equal(ecs.label, 'ECS (Review)');
    assert.equal(ecs.priority, 'nice_to_have');
    assert.equal(ecs.needsReview, true);
    assert.equal(ecs.linkedNotes[0].needsReview, true);
  });

  it('parses real vault #must / #nice tags, ## headings, and (RR) notes', () => {
    const markdown = `
tags: [[2026 roadmap]] [[Authentication and Authorization]]
### 1. Basics #must
- [x] AuthN vs AuthZ → [[(RR) Authentication vs Authorization]]
- [ ] Hashing

### 5. Key Management #nice
> Demand: [[Skills demand#Web security|web security 6/17]]
- [x] JWKS

## 15. System Design Questions #must
- [ ] 
`;
    const sections = parseRoadmapMarkdown({
      markdown,
      topicId: 'topic-security',
      sourcePath: 'Auth/- Roadmap.md',
    });
    assert.equal(sections.length, 3);
    assert.equal(sections[0].priority, 'required');
    assert.equal(sections[0].needsReview, true);
    assert.equal(sections[1].priority, 'nice_to_have');
    assert.equal(sections[1].items.length, 1);
    assert.equal(sections[2].label, '15. System Design Questions');
    assert.equal(sections[2].items.length, 0);
    assert.equal(getSectionStats(sections[2]).isEmpty, true);
  });

  it('parses the real API Design/- Roadmap.md in the vault if present', t => {
    const vaultBase = process.env.TEST_VAULT_PATH?.trim();
    if (!vaultBase) {
      t.skip('TEST_VAULT_PATH is not configured');
      return;
    }

    const realPath = join(vaultBase, 'API Design', '- Roadmap.md');
    if (!existsSync(realPath)) {
      t.skip('API Design/- Roadmap.md not present in TEST_VAULT_PATH');
      return;
    }

    const markdown = readFileSync(realPath, 'utf8');
    const sections = parseRoadmapMarkdown({
      markdown,
      topicId: 'topic-api',
      sourcePath: realPath,
    });
    assert.equal(sections.length, 3);
    assert.equal(sections[0].priority, 'required');
    assert.equal(sections[0].items.length, 11);
    assert.equal(sections[1].priority, 'required');
    assert.equal(sections[1].items.length, 8);
    assert.equal(sections[2].priority, 'nice_to_have');
    assert.equal(sections[2].items.length, 2);
    assert.equal(sections[0].linkedNotes.length, 2);
  });
});

describe('Side Quests parsing', () => {
  it('parses top-level - Side Quests/- Roadmap.md without note references', () => {
    const markdown = `
### Rust CLI Tooling
- [ ] Build log parser CLI with \`clap\` & \`tokio\`
- [ ] Benchmark against Go equivalent

### Prod Incident: Postgres Deadlock
- [x] Reproduce deadlock locally
- [ ] Add lock ordering lint rule

### Zero-Downtime DB Migration
- [x] Expand-Contract dual-write
- [x] Batched backfill
`;
    const quests = parseSideQuestsRoadmapMarkdown({
      markdown,
      sourcePath: '- Side Quests/- Roadmap.md',
    });
    assert.equal(quests.length, 3);
    assert.equal(quests[0].lifecycle, 'new');
    assert.equal(quests[0].linkedNotes.length, 0);
    assert.equal(quests[1].lifecycle, 'in_progress');
    assert.equal(quests[1].done, 1);
    assert.equal(quests[1].total, 2);
    assert.equal(quests[2].lifecycle, 'completed');
    assert.equal(quests[2].pct, 1);
  });

  it('handles archived subfolder quests via - Roadmap.md', () => {
    const quest = parseSideQuestChecklistMarkdown({
      markdown: '- [ ] Still open item',
      label: 'Stripe Webhook Outage',
      folderPath: '- Side Quests/_Archive/Stripe Webhook Outage/- Roadmap.md',
      sourcePath: '- Side Quests/_Archive/Stripe Webhook Outage/- Roadmap.md',
      archived: true,
      seqIndex: 4,
    });
    assert.equal(quest.lifecycle, 'completed');
    assert.equal(quest.serial, 'SQ_04');
  });

  it('treats side quest folders without a roadmap/checklist file as completed', () => {
    const lifecycle = computeQuestLifecycle({
      hasChecklist: false,
      done: 0,
      total: 0,
      archived: false,
    });
    assert.equal(lifecycle, 'completed');
  });

  it('excludes Side Quests from overall required/nice progress bars', () => {
    const quests = parseSideQuestsRoadmapMarkdown({
      markdown: '### Extra Quest\n- [x] Done item\n- [ ] Open item',
      sourcePath: '- Side Quests/- Roadmap.md',
    });
    const stats = getOverallStats({ topics: [], sideQuests: quests });
    assert.equal(stats.reqTotal, 0);
    assert.equal(stats.niceTotal, 0);
    assert.equal(stats.activeQuests, 1);
    assert.equal(stats.doneQuests, 0);
  });
});

describe('parseNotePreviewSections', () => {
  it('strips YAML frontmatter and splits headings cleanly', () => {
    const markdown = `---
tags: [test]
---
# Main Title
Intro line

## First Section
- bullet 1
- bullet 2

### Sub Heading
\`\`\`ts
// # not a heading
const x = 1;
\`\`\`
`;
    const sections = parseNotePreviewSections(markdown, 'Fallback');
    assert.equal(sections.length, 3);
    assert.equal(sections[0].heading, 'Main Title');
    assert.equal(sections[1].heading, 'First Section');
    assert.equal(sections[2].heading, 'Sub Heading');
    assert.ok(sections[2].body.includes('# not a heading'));
  });
});

describe('buildLinkedNotes & topic stats', () => {
  it('deduplicates notes and aggregates topic stats', () => {
    const first = parseObsidianBullet('- [x] One → [[Note A#H1]]');
    const second = parseObsidianBullet('- [ ] Two → [[Note A#H2]]');
    assert.ok(first);
    assert.ok(second);
    const items = [first, second];
    const groups = buildLinkedNotes(items);
    assert.equal(groups.length, 1);
    assert.equal(groups[0].references.length, 2);

    const sections = parseRoadmapMarkdown({
      markdown: '### S1 #must\n- [x] A\n- [ ] B\n### S2 #nice\n- [x] C',
      topicId: 'topic-x',
      sourcePath: 'X/- Roadmap.md',
    });
    const topicStats = getTopicStats({
      id: 'topic-x',
      label: 'X',
      shortLabel: 'X',
      serial: 'FNC_0',
      folder: 'X',
      sourcePath: 'X/- Roadmap.md',
      hasRoadmapFile: true,
      sections,
      angle: 0,
      x: 0,
      y: 0,
    });
    assert.equal(topicStats.reqDone, 1);
    assert.equal(topicStats.reqTotal, 2);
    assert.equal(topicStats.niceDone, 1);
    assert.equal(topicStats.niceTotal, 1);
    assert.equal(topicStats.totalDone, 2);
    assert.equal(topicStats.totalItems, 3);
  });

  it('counts unique (RR) review notes instead of duplicating shared links across sections and quests', () => {
    const sharedPath = 'API Design/(RR) Rate Limiting.md';
    const topicA = {
      id: 'topic-api',
      label: 'API Design',
      shortLabel: 'API',
      serial: 'S1',
      folder: 'API Design',
      sourcePath: 'API Design/- Roadmap.md',
      hasRoadmapFile: true,
      sections: [
        {
          id: 'topic-api__0',
          topicId: 'topic-api',
          label: 'Sec 1',
          rawHeading: 'Sec 1',
          priority: 'required' as const,
          sourcePath: 'API Design/- Roadmap.md',
          items: [],
          linkedNotes: [
            {
              notePath: '(RR) Rate Limiting',
              noteName: '(RR) Rate Limiting',
              resolvedPath: sharedPath,
              needsReview: true,
              references: [],
            },
          ],
          needsReview: true,
          x: 0,
          y: 0,
        },
        {
          id: 'topic-api__1',
          topicId: 'topic-api',
          label: 'Sec 2',
          rawHeading: 'Sec 2',
          priority: 'required' as const,
          sourcePath: 'API Design/- Roadmap.md',
          items: [],
          linkedNotes: [
            {
              notePath: 'Rate Limiting',
              noteName: 'Rate Limiting',
              resolvedPath: sharedPath,
              needsReview: true,
              references: [],
            },
          ],
          needsReview: true,
          x: 0,
          y: 0,
        },
      ],
      unlinkedReviewNotes: [
        { name: '(RR) Auth Checklist', path: 'API Design/(RR) Auth Checklist.md' },
      ],
      angle: 0,
      x: 0,
      y: 0,
    };

    const topicStats = getTopicStats(topicA);
    assert.equal(topicStats.reviewCount, 2);

    const overall = getOverallStats({
      topics: [topicA],
      sideQuests: [
        {
          id: 'sq-1',
          serial: 'SQ_01',
          label: 'Rate Limit Drill',
          folderPath: '- Side Quests/Rate Limit Drill/',
          sourcePath: '- Side Quests/Rate Limit Drill/- Roadmap.md',
          hasChecklist: true,
          archived: false,
          items: [],
          linkedNotes: [
            {
              notePath: 'API Design/(RR) Rate Limiting',
              noteName: '(RR) Rate Limiting',
              resolvedPath: sharedPath,
              needsReview: true,
              references: [],
            },
          ],
          needsReview: true,
          total: 1,
          done: 0,
          pct: 0,
          lifecycle: 'new',
          x: 0,
          y: 0,
        },
      ],
    });
    assert.equal(overall.reviewCount, 2);

    const notes = collectReviewNotes({ topics: [topicA], sideQuests: [] });
    assert.equal(notes.length, 2);
    const rateLimitEntry = notes.find(entry => entry.resolvedPath === sharedPath);
    assert.equal(rateLimitEntry?.references.length, 2);
  });
});
