import {
  buildTopicSerial,
  formatTopicShortLabel,
} from '../../src/format/build-element-badge-svg.ts';
import type {
  LinkedNoteGroup,
  ParsedBullet,
  RoadmapSection,
  RoadmapTopic,
  SectionPriority,
  SideQuest,
  SideQuestLifecycle,
  UnlinkedReviewNote,
  VaultRoadmapData,
} from '../../src/model/roadmap-types.ts';
import { slugify } from '../../src/parser/parse-wikilink.ts';

interface MockRoadmapPreset {
  id: string;
  label: string;
  description: string;
  approxNodes: number;
  build: () => VaultRoadmapData;
}

interface PresetSpec {
  id: string;
  label: string;
  description: string;
  approxNodes: number;
  seed: number;
  sectionCounts?: readonly number[];
  mappedCount?: number;
  pillRange?: readonly [number, number];
  stubCount?: number;
  activeQuests?: number;
  completedQuests?: number;
  linkedQuests?: number;
}

interface SeededRng {
  next: () => number;
  int: (min: number, max: number) => number;
  chance: (probability: number) => boolean;
  pick: <T>(items: readonly T[]) => T;
}

interface BuildSectionOptions {
  topicId: string;
  folderName: string;
  sourcePath: string;
  index: number;
  rng: SeededRng;
}

interface BuildSideQuestsOptions {
  topics: RoadmapTopic[];
  activeCount: number;
  completedCount: number;
  linkedCount: number;
  rng: SeededRng;
}

// First 16 match built-in SVG stencils in src/config/topic-icons.ts; the rest exercise element-badge fallback.
const DOMAIN_NAMES: readonly string[] = [
  'Databases', 'Distributed Systems', 'Coding Practice', 'AI-Assisted Development',
  'Kubernetes & Containers', 'Observability', 'Caching', 'Testing',
  'API Design', 'Message Queues', 'Leadership & Behavioral', 'Auth & Security',
  'AWS Cloud', 'Object Storage', 'Frontend', 'Serverless',
  'Networking & DNS', 'CI/CD Pipelines', 'Terraform & IaC', 'Linux & OS Internals',
  'Go Concurrency', 'Rust Systems', 'TypeScript Runtime', 'Event-Driven Architecture',
  'Data Engineering', 'Search & Indexing', 'Performance Tuning', 'Incident Response',
  'Payments & Billing', 'Multi-Tenancy', 'Feature Flags', 'Release Engineering',
  'Service Mesh', 'Zero Trust', 'Disaster Recovery', 'FinOps & Cost',
  'GraphQL Federation', 'gRPC & Protobuf', 'WebSockets & Realtime', 'Browser Internals',
  'Design Systems', 'Accessibility', 'Mobile Architecture', 'Edge Computing',
  'CDN & Media', 'Compliance & Audit', 'Privacy Engineering', 'Secrets Management',
  'Chaos Engineering', 'Capacity Planning', 'Load Balancing', 'Rate Limiting',
  'Workflow Orchestration', 'Batch Processing', 'Stream Analytics', 'Vector Search',
  'MLOps & Serving', 'Developer Experience', 'Monorepo Tooling', 'Technical Writing',
];

// Mix of crisp 1-line and realistic 2-line titles to stress pill wrapping and truncation.
const SECTION_STEMS: readonly string[] = [
  'Core Mental Model', 'Query Plans & Indexes', 'ACID & Isolation Levels',
  'Replication & Failover', 'Sharding & Partitioning', 'Connection Pooling',
  'Distributed Consensus, Raft & Leader Election', 'Backpressure & Flow Control',
  'Idempotency Keys & Exactly-Once Semantics', 'Circuit Breakers & Bulkheads',
  'Telemetry, Metrics & Cardinality Budgets', 'Distributed Tracing & Context Propagation',
  'Cache Invalidation, Stampedes & TTL Jitter', 'Contract Testing & Fault Injection',
  'Pagination, Filtering & Cursor Stability', 'Schema Evolution & Zero-Downtime Migrations',
  'OAuth2, OIDC & Short-Lived Token Rotation', 'Container Scheduling & Resource Quotas',
  'Multi-Region Active-Active Routing & DNS', 'Cold Starts, SnapStart & Concurrency Limits',
  'Dead-Letter Queues & Poison Pill Recovery', 'Structured Logging & SLO Burn Alerts',
  'Threat Modeling & Least-Privilege IAM', 'Load Shedding & Adaptive Rate Limiting',
  'Write-Ahead Logs & Crash Recovery', 'Memory Profiling & GC Pause Analysis',
  'Event Sourcing & CQRS Read Projections', 'Saga Orchestration vs Choreography',
  'Canary Rollouts & Automated Rollbacks', 'Encryption at Rest & Envelope KMS Keys',
  'Storage Tiers, Lifecycle Rules & Multipart Uploads', 'Core Web Vitals & Hydration Budgets',
];

const BULLET_VERBS: readonly string[] = [
  'Compare failure modes and trade-offs for', 'Benchmark tail latency behavior under',
  'Sketch architecture diagram covering', 'Review production postmortem patterns in',
  'Implement minimal prototype verifying', 'Explain interview edge cases around',
];

const QUEST_TITLES: readonly string[] = [
  'Build Raft KV Store', 'Zero-Copy Log Parser', 'Postgres Vacuum Lab',
  'Redis Cluster Failover Drill', 'OpenTelemetry Collector Pipeline', 'Custom gRPC Load Balancer',
  'JWT Rotation Audit', 'Kubernetes Pod Disruption Chaos', 'Dead-Letter Replay CLI',
  'SQLite WAL Internals Study', 'Terraform Drift Detector', 'Rate Limiter Token Bucket',
  'Flamegraph Hotspot Triage', 'HTTP/3 QUIC Handshake Trace', 'S3 Multipart Resumable Upload',
  'Webhook Signature Verifier', 'Outbox Pattern Worker', 'Shadow Traffic Replay Harness',
  'Circuit Breaker State Machine', 'GraphQL N+1 DataLoader Audit', 'Blue-Green DB Migration Drill',
  'eBPF Socket Latency Probe', 'Vector HNSW Recall Tuning', 'Monorepo Remote Cache Setup',
  'SLO Error Budget Policy', 'Secrets Rotation Lambda', 'Bloom Filter Cache Guard',
  'Idempotent Checkout Flow', 'Browser Main-Thread Profiler', 'Canary Metric Gate Script',
  'LSM-Tree Compaction Sim', 'Distributed Lock Fencing Tokens',
];

const PRESET_SPECS: readonly PresetSpec[] = [
  { id: '01-single-core', label: '01 · Single Core (1)', description: 'Core only: 0 domains, 0 side quests.', approxNodes: 1, seed: 101 },
  { id: '02-tiny-2-domains', label: '02 · Tiny 2 Domains (12)', description: '2 domains (3 & 5 pills) + 1 active quest.', approxNodes: 12, seed: 202, sectionCounts: [3, 5], activeQuests: 1, linkedQuests: 1 },
  { id: '03-one-domain-80', label: '03 · One Domain × 80 (82)', description: '1 domain × 80 pills, 0 quests.', approxNodes: 82, seed: 303, sectionCounts: [80] },
  { id: '04-radial-8x10', label: '04 · Radial 8×10 (93)', description: '8 domains × 10 pills + 4 quests (2 linked).', approxNodes: 93, seed: 404, mappedCount: 8, pillRange: [10, 10], activeQuests: 2, completedQuests: 2, linkedQuests: 2 },
  { id: '05-roadmap-18', label: '05 · Roadmap 18 (180)', description: '17 skewed mapped domains (2–18 pills) + 1 stub + 6 quests.', approxNodes: 180, seed: 505, sectionCounts: [18, 16, 14, 13, 12, 11, 10, 10, 9, 9, 8, 7, 6, 5, 3, 2, 2], stubCount: 1, activeQuests: 4, completedQuests: 2, linkedQuests: 4 },
  { id: '06-extreme-skew', label: '06 · Extreme Skew (91)', description: '1 domain × 40 pills + 15 domains × 2 pills + 4 quests.', approxNodes: 91, seed: 606, sectionCounts: [40, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2], activeQuests: 2, completedQuests: 2, linkedQuests: 2 },
  { id: '07-wide-60x1', label: '07 · Wide 60×1 (127)', description: '60 domains × 1 pill + 6 quests.', approxNodes: 127, seed: 707, mappedCount: 60, pillRange: [1, 1], activeQuests: 4, completedQuests: 2, linkedQuests: 4 },
  { id: '08-quest-storm-55', label: '08 · Quest Storm 55 (203)', description: '16 domains (6–10 pills) + 55 quests (32 active, 23 done, 60% linked).', approxNodes: 203, seed: 808, mappedCount: 16, pillRange: [6, 10], activeQuests: 32, completedQuests: 23, linkedQuests: 33 },
  { id: '09a-stubs-all-12', label: '09a · All Stubs 12 (13)', description: '12 unmapped stubs, 0 mapped domains, 0 quests.', approxNodes: 13, seed: 901, stubCount: 12 },
  { id: '09b-stubs-mixed', label: '09b · Mixed Stubs (161)', description: '16 mapped domains (6–10 pills) + 8 stubs + 4 quests.', approxNodes: 161, seed: 902, mappedCount: 16, pillRange: [6, 10], stubCount: 8, activeQuests: 2, completedQuests: 2, linkedQuests: 2 },
  { id: '10-mega-500', label: '10 · Mega 500 (515)', description: '20 domains (22–26 pills) + 16 quests.', approxNodes: 515, seed: 1010, mappedCount: 20, pillRange: [22, 26], activeQuests: 10, completedQuests: 6, linkedQuests: 10 },
  { id: '11-ultra-1000', label: '11 · Ultra 1000 (1,000)', description: '25 domains × 38 pills + 24 quests (exact 1,000 nodes).', approxNodes: 1000, seed: 1111, mappedCount: 25, pillRange: [38, 38], activeQuests: 14, completedQuests: 10, linkedQuests: 15 },
];

const MOCK_ROADMAP_PRESETS: readonly MockRoadmapPreset[] = PRESET_SPECS.map(spec => ({
  id: spec.id,
  label: spec.label,
  description: spec.description,
  approxNodes: spec.approxNodes,
  build: () => buildRoadmapFromSpec(spec),
}));

const PRESETS_BY_ID = new Map(MOCK_ROADMAP_PRESETS.map(preset => [preset.id, preset]));

function getMockRoadmapPreset(id: string): MockRoadmapPreset | undefined {
  return PRESETS_BY_ID.get(id);
}

/**
 * Generates a fresh, deterministic `VaultRoadmapData` graph for a preset spec.
 * Re-seeding on every call guarantees identical structure without shared mutable state.
 */
function buildRoadmapFromSpec(spec: PresetSpec): VaultRoadmapData {
  const rng = createSeededRng(spec.seed);
  const mappedCounts = resolveMappedCounts(spec, rng);
  const slots = interleaveTopicSlots(mappedCounts, spec.stubCount ?? 0);

  const topics = slots.map((sectionCount, index) =>
    buildTopic(getDomainName(index), sectionCount, rng),
  );
  const sideQuests = buildSideQuests({
    topics,
    activeCount: spec.activeQuests ?? 0,
    completedCount: spec.completedQuests ?? 0,
    linkedCount: spec.linkedQuests ?? 0,
    rng,
  });

  return { topics, sideQuests };
}

function resolveMappedCounts(spec: PresetSpec, rng: SeededRng): number[] {
  if (spec.sectionCounts) return [...spec.sectionCounts];
  const count = spec.mappedCount ?? 0;
  if (count <= 0) return [];

  const [minPills, maxPills] = spec.pillRange ?? [4, 8];
  return Array.from({ length: count }, () => rng.int(minPills, maxPills));
}

function interleaveTopicSlots(mappedCounts: number[], stubCount: number): number[] {
  if (stubCount <= 0) return mappedCounts;
  if (mappedCounts.length === 0) return Array.from({ length: stubCount }, () => 0);

  const total = mappedCounts.length + stubCount;
  const slots: number[] = [];
  let mappedIdx = 0;
  let stubsPlaced = 0;

  for (let i = 0; i < total; i++) {
    const shouldPlaceStub =
      stubsPlaced < stubCount &&
      (mappedIdx >= mappedCounts.length || Math.floor(((i + 1) * stubCount) / total) > stubsPlaced);
    if (shouldPlaceStub) {
      slots.push(0);
      stubsPlaced++;
    } else {
      slots.push(mappedCounts[mappedIdx++]);
    }
  }

  return slots;
}

function buildTopic(folderName: string, sectionCount: number, rng: SeededRng): RoadmapTopic {
  const topicId = `topic-${slugify(folderName)}`;
  const hasRoadmapFile = sectionCount > 0;
  const sourcePath = hasRoadmapFile ? `${folderName}/- Roadmap.md` : null;
  const sections = hasRoadmapFile
    ? Array.from({ length: sectionCount }, (_, index) =>
        buildSection({ topicId, folderName, sourcePath: sourcePath!, index, rng }),
      )
    : [];
  const unlinkedReviewNotes: UnlinkedReviewNote[] =
    hasRoadmapFile && rng.chance(0.22)
      ? [{ name: `${folderName} Deep Dive (RR)`, path: `${folderName}/${folderName} Deep Dive (RR).md` }]
      : [];

  return {
    id: topicId,
    label: folderName,
    shortLabel: formatTopicShortLabel(folderName),
    serial: buildTopicSerial(folderName),
    folder: folderName,
    sourcePath,
    hasRoadmapFile,
    sections,
    ...(unlinkedReviewNotes.length > 0 ? { unlinkedReviewNotes } : {}),
    angle: 0,
    x: 0,
    y: 0,
  };
}

function buildSection({ topicId, folderName, sourcePath, index, rng }: BuildSectionOptions): RoadmapSection {
  const priority: SectionPriority = rng.chance(0.2) ? 'nice_to_have' : 'required';
  const needsReview = rng.chance(0.13);
  const reviewViaHeading = needsReview && rng.chance(0.5);
  const baseTitle = buildSectionTitle(index, rng);
  const label = reviewViaHeading ? `${baseTitle} (RR)` : baseTitle;
  const stem = baseTitle.replace(/^\d+\.\s*/, '');

  const itemCount = rng.int(2, 5);
  const doneCount = pickCompletionCount(itemCount, rng);
  const reviewViaNote = needsReview && !reviewViaHeading;
  const attachNote = reviewViaNote || (!needsReview && rng.chance(0.35));
  const noteName = `${stem}${reviewViaNote ? ' (RR)' : ''}`;
  const notePath = `${folderName}/${noteName}`;

  const items: ParsedBullet[] = Array.from({ length: itemCount }, (_, idx) => ({
    done: idx < doneCount,
    partTag: itemCount >= 4 && idx === 0 ? 'Part 1' : '',
    title: `${rng.pick(BULLET_VERBS)} ${stem}`,
    details: idx === 0 ? 'Cover latency, consistency, and operational limits.' : '',
    isDense: idx === 0 && rng.chance(0.3),
    links: attachNote && idx === 0
      ? [{ raw: `[[${notePath}]]`, linkTarget: notePath, notePath, noteName, heading: '', alias: '' }]
      : [],
  }));
  const linkedNotes: LinkedNoteGroup[] = attachNote
    ? [{
        notePath,
        noteName,
        resolvedPath: `${notePath}.md`,
        needsReview: reviewViaNote,
        references: [{ heading: '', alias: '', itemTitle: items[0].title, done: items[0].done, linkTarget: notePath }],
      }]
    : [];

  return {
    id: `${topicId}__${index}_${slugify(label) || `section-${index + 1}`}`,
    topicId,
    label,
    rawHeading: `${label} ${priority === 'nice_to_have' ? '#nice' : '#must'}`,
    priority,
    sourcePath,
    items,
    linkedNotes,
    needsReview,
    x: 0,
    y: 0,
  };
}

function buildSideQuests({ topics, activeCount, completedCount, linkedCount, rng }: BuildSideQuestsOptions): SideQuest[] {
  const totalCount = activeCount + completedCount;
  if (totalCount === 0) return [];

  const mappedTopics = topics.filter(topic => topic.hasRoadmapFile);
  const targetTopics = mappedTopics.length > 0 ? mappedTopics : topics;
  const cappedLinks = targetTopics.length > 0 ? Math.min(linkedCount, totalCount) : 0;
  const linkedIndices = new Set(
    Array.from({ length: cappedLinks }, (_, i) => Math.floor((i * totalCount) / cappedLinks)),
  );

  return Array.from({ length: totalCount }, (_, idx) => {
    const seq = idx + 1;
    const isCompleted = idx >= activeCount;
    const archived = isCompleted && rng.chance(0.5);
    const label = buildQuestTitle(idx);
    const folderPath = `- Side Quests/${archived ? '_Archive/' : ''}${label}`;
    const itemCount = rng.int(2, 5);
    const doneCount = isCompleted ? itemCount : rng.chance(0.45) ? 0 : rng.int(1, itemCount - 1);
    const lifecycle: SideQuestLifecycle = isCompleted ? 'completed' : doneCount === 0 ? 'new' : 'in_progress';
    const relatedTopicId = linkedIndices.has(idx) ? targetTopics[idx % targetTopics.length].id : undefined;

    return {
      id: `sq-${seq}-${slugify(label) || 'quest'}`,
      serial: `SQ_${String(seq).padStart(2, '0')}`,
      label,
      folderPath,
      sourcePath: `${folderPath}/- Roadmap.md`,
      hasChecklist: true,
      archived,
      ...(relatedTopicId ? { relatedTopicId } : {}),
      items: Array.from({ length: itemCount }, (__, bIdx) => ({
        done: bIdx < doneCount,
        partTag: '',
        title: `Milestone ${bIdx + 1}: ${label}`,
        details: '',
        isDense: false,
        links: [],
      })),
      linkedNotes: [],
      needsReview: rng.chance(0.12),
      total: itemCount,
      done: doneCount,
      pct: itemCount > 0 ? doneCount / itemCount : 0,
      lifecycle,
      x: 0,
      y: 0,
    };
  });
}

function getDomainName(index: number): string {
  if (index < DOMAIN_NAMES.length) return DOMAIN_NAMES[index];

  return `${DOMAIN_NAMES[index % DOMAIN_NAMES.length]} ${Math.floor(index / DOMAIN_NAMES.length) + 1}`;
}

function buildSectionTitle(index: number, rng: SeededRng): string {
  const num = String(index + 1).padStart(2, '0');
  const stem = SECTION_STEMS[index % SECTION_STEMS.length];
  if (index < SECTION_STEMS.length) return `${num}. ${stem}`;

  return `${num}. ${stem} — ${rng.pick(['Deep Dive', 'Production Lab', 'Failure Drills'])}`;
}

function buildQuestTitle(index: number): string {
  const base = QUEST_TITLES[index % QUEST_TITLES.length];
  if (index < QUEST_TITLES.length) return base;

  return `${base} (${['Hardening', 'Load Test', 'v2'][Math.floor(index / QUEST_TITLES.length) % 3]})`;
}

function pickCompletionCount(total: number, rng: SeededRng): number {
  const roll = rng.next();
  if (roll < 0.34) return 0;
  if (roll < 0.68) return total;

  return rng.int(1, Math.max(1, total - 1));
}

function createSeededRng(seed: number): SeededRng {
  let state = seed >>> 0;

  function next(): number {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    chance: probability => next() < probability,
    pick: items => items[Math.floor(next() * items.length)],
  };
}

export { MOCK_ROADMAP_PRESETS, getMockRoadmapPreset };
export type { MockRoadmapPreset };
