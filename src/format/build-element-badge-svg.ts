import { escapeHtml } from './format-markdown-html.ts';

const MAX_SHORT_LABEL_LEN = 18;

/**
 * Generates a periodic-table-inspired 2-character symbol from a folder/domain name:
 * - Multiple words: first character of the first two words (e.g. "System Design" -> "Sd").
 * - Single word: first two characters (e.g. "Feedback" -> "Fe", "Random" -> "Ra").
 * - Leading ".", "-", "_" prefixes and leading pure-numeric indices are skipped when letters exist.
 */
function getElementSymbol(name: string): string {
  const cleaned = name.trim().replace(/^[.\-_\s]+/, '');
  if (!cleaned) return '??';

  const rawTokens = cleaned.split(/[^a-zA-Z0-9]+/).filter(Boolean);
  if (rawTokens.length === 0) {
    return formatSymbolPair(cleaned.slice(0, 2));
  }

  const alphaTokens = rawTokens.filter(token => /[a-zA-Z]/.test(token));
  const tokens = alphaTokens.length > 0 ? alphaTokens : rawTokens;

  if (tokens.length >= 2) {
    return formatSymbolPair(`${tokens[0][0]}${tokens[1][0]}`);
  }

  return formatSymbolPair(tokens[0].slice(0, 2));
}

/**
 * Renders a chemistry-element-inspired 100x100 inner SVG emblem using `currentColor`
 * so fallback topic hubs automatically inherit all semantic status colors.
 */
function buildElementBadgeSvg(name: string): string {
  const symbol = escapeHtml(getElementSymbol(name));
  const atomicNum = getElementAtomicNumber(name);

  return `
    <path
      d="M 12,18 L 18,12 L 82,12 L 88,18 L 88,82 L 82,88 L 18,88 L 12,82 Z"
      fill="currentColor"
      fill-opacity="0.06"
      stroke="currentColor"
      stroke-opacity="0.34"
      stroke-width="2"
    />
    <path
      d="M 12,28 L 12,18 L 18,12 L 28,12 M 72,12 L 82,12 L 88,18 L 88,28 M 88,72 L 88,82 L 82,88 L 72,88 M 28,88 L 18,88 L 12,82 L 12,72"
      fill="none"
      stroke="currentColor"
      stroke-opacity="0.82"
      stroke-width="2.4"
      stroke-linecap="square"
    />
    <text
      x="19"
      y="27"
      fill="currentColor"
      fill-opacity="0.65"
      font-family="'JetBrains Mono', monospace"
      font-size="11.5"
      font-weight="700"
    >${atomicNum}</text>
    <text
      x="50"
      y="67"
      text-anchor="middle"
      fill="currentColor"
      font-family="'Chakra Petch', sans-serif"
      font-size="44"
      font-weight="700"
      letter-spacing="-0.01em"
    >${symbol}</text>
    <line
      x1="24"
      y1="79"
      x2="76"
      y2="79"
      stroke="currentColor"
      stroke-opacity="0.38"
      stroke-width="1.8"
    />
  `;
}

function getElementAtomicNumber(name: string): string {
  const num = (hashString(name.toLowerCase()) % 99) + 1;

  return String(num).padStart(2, '0');
}

function buildTopicSerial(folderName: string): string {
  const hash = hashString(folderName.toLowerCase());
  const blockA = String(1000 + (hash % 9000));
  const blockB = String(1000 + (Math.floor(hash / 9000) % 9000));

  return `FNC_${blockA} ${blockB}`;
}

function formatTopicShortLabel(folderName: string): string {
  const upper = folderName.trim().toUpperCase();
  if (upper.length <= MAX_SHORT_LABEL_LEN) return upper;

  return `${upper.slice(0, MAX_SHORT_LABEL_LEN - 1).trimEnd()}…`;
}

function formatSymbolPair(raw: string): string {
  if (raw.length === 0) return '??';
  if (raw.length === 1) return raw[0].toUpperCase();

  return `${raw[0].toUpperCase()}${raw[1].toLowerCase()}`;
}

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}

export {
  buildElementBadgeSvg,
  buildTopicSerial,
  formatTopicShortLabel,
  getElementAtomicNumber,
  getElementSymbol,
};
