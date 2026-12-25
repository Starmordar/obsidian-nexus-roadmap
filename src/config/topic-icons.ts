import center2026Svg from '../../icons/center-2026.svg';
import ribbonSkillTreeSvg from '../../icons/ribbon-skill-tree.svg';
import sideQuestsSvg from '../../icons/side-quests.svg';
import topicAiSvg from '../../icons/topic-ai.svg';
import topicApiSvg from '../../icons/topic-api.svg';
import topicAwsSvg from '../../icons/topic-aws.svg';
import topicCachingSvg from '../../icons/topic-caching.svg';
import topicCodingSvg from '../../icons/topic-coding.svg';
import topicDatabasesSvg from '../../icons/topic-databases.svg';
import topicDistSysSvg from '../../icons/topic-dist-sys.svg';
import topicFrontendSvg from '../../icons/topic-frontend.svg';
import topicK8sSvg from '../../icons/topic-k8s.svg';
import topicLeadershipSvg from '../../icons/topic-leadership.svg';
import topicObservabilitySvg from '../../icons/topic-observability.svg';
import topicQueuesSvg from '../../icons/topic-queues.svg';
import topicSecuritySvg from '../../icons/topic-security.svg';
import topicServerlessSvg from '../../icons/topic-serverless.svg';
import topicStorageSvg from '../../icons/topic-storage.svg';
import topicTestingSvg from '../../icons/topic-testing.svg';
import { buildElementBadgeSvg } from '../format/build-element-badge-svg.ts';

const CENTER_ICON_SVG = extractInnerSvg(center2026Svg);
const RIBBON_ICON_ID = 'cyber-roadmap-swordfish';
const RIBBON_ICON_SVG = extractInnerSvg(ribbonSkillTreeSvg);
const SIDE_QUESTS_ICON_SVG = extractInnerSvg(sideQuestsSvg);

interface IconAliasEntry {
  svg: string;
  names: string[];
}

const ICON_ALIAS_ENTRIES: IconAliasEntry[] = [
  {
    svg: extractInnerSvg(topicDatabasesSvg),
    names: ['databases', 'databases (sql, nosql)', 'database', 'sql', 'nosql'],
  },
  {
    svg: extractInnerSvg(topicDistSysSvg),
    names: [
      'distributed systems',
      'system design & distributed systems',
      'system design',
      'dist. systems',
    ],
  },
  {
    svg: extractInnerSvg(topicCodingSvg),
    names: [
      'coding practice & take-homes',
      'coding',
      'coding practice',
      'coding prep',
      'dsa',
      'algorithms',
    ],
  },
  {
    svg: extractInnerSvg(topicAiSvg),
    names: ['ai-assisted development', 'ai-assisted', 'ai', 'llm', 'machine learning'],
  },
  {
    svg: extractInnerSvg(topicK8sSvg),
    names: ['kubernetes & containers', 'kubernetes', 'k8s', 'containers', 'docker'],
  },
  {
    svg: extractInnerSvg(topicObservabilitySvg),
    names: ['observability', 'monitoring', 'telemetry', 'logging'],
  },
  {
    svg: extractInnerSvg(topicCachingSvg),
    names: ['caching', 'caching (redis)', 'redis', 'cache'],
  },
  {
    svg: extractInnerSvg(topicTestingSvg),
    names: ['testing', 'tests', 'qa'],
  },
  {
    svg: extractInnerSvg(topicApiSvg),
    names: ['api design', 'api', 'apis', 'rest', 'graphql'],
  },
  {
    svg: extractInnerSvg(topicQueuesSvg),
    names: ['message queues & streaming', 'message queues', 'queues', 'streaming', 'kafka'],
  },
  {
    svg: extractInnerSvg(topicLeadershipSvg),
    names: ['leadership & behavioral', 'leadership', 'behavioral'],
  },
  {
    svg: extractInnerSvg(topicSecuritySvg),
    names: [
      'authentification & authorization',
      'authentication & authorization',
      'auth & security',
      'security',
      'auth',
    ],
  },
  {
    svg: extractInnerSvg(topicAwsSvg),
    names: ['aws', 'aws (general)', 'aws cloud', 'cloud'],
  },
  {
    svg: extractInnerSvg(topicStorageSvg),
    names: ['object storage', 'storage', 's3'],
  },
  {
    svg: extractInnerSvg(topicFrontendSvg),
    names: ['ui', 'frontend', 'frontend (ui)', 'web'],
  },
  {
    svg: extractInnerSvg(topicServerlessSvg),
    names: ['serverless', 'lambda', 'functions'],
  },
];

const FOLDER_ICON_LOOKUP = buildFolderIconLookup(ICON_ALIAS_ENTRIES);

/**
 * Looks up a bundled SVG stencil by normalized folder/domain name.
 * Returns `null` when no custom SVG matches so callers can fall back to the
 * chemistry-element emblem.
 */
function resolveTopicIconSvg(name: string): string | null {
  const key = normalizeIconLookupKey(name);

  return FOLDER_ICON_LOOKUP.get(key) ?? null;
}

/**
 * Returns the custom SVG stencil for a domain when available, or delegates to the
 * active theme's fallback badge generator otherwise.
 */
function getTopicArtSvg(
  name: string,
  buildFallbackBadge: (label: string) => string = buildElementBadgeSvg,
): string {
  return resolveTopicIconSvg(name) ?? buildFallbackBadge(name);
}

function buildFolderIconLookup(entries: IconAliasEntry[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const entry of entries) {
    for (const alias of entry.names) {
      map.set(normalizeIconLookupKey(alias), entry.svg);
    }
  }

  return map;
}

function normalizeIconLookupKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/\s*(?:&|\+|\band\b)\s*/g, ' & ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Strips the XML declaration and outer `<svg>` wrapper so standalone 100x100 icons
 * can be embedded inside `<g>` or `<svg viewBox="0 0 100 100">` containers.
 */
function extractInnerSvg(rawSvg: string): string {
  const withoutXml = rawSvg.replace(/<\?xml[^>]*\?>/gi, '').trim();
  const match = withoutXml.match(/<svg[^>]*>([\s\S]*?)<\/svg>/i);

  return match ? match[1].trim() : withoutXml;
}

export {
  CENTER_ICON_SVG,
  RIBBON_ICON_ID,
  RIBBON_ICON_SVG,
  SIDE_QUESTS_ICON_SVG,
  getTopicArtSvg,
  resolveTopicIconSvg,
};
