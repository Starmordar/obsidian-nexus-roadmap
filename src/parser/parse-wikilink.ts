import type { ParsedWikilink } from '../model/roadmap-types.ts';

const REVIEW_FLAG_RE = /(?:\(review\)|\(rr\))/i;

function hasReviewFlag(text: string): boolean {
  return REVIEW_FLAG_RE.test(text || '');
}

function slugify(value: string): string {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function parseSingleWikilink(inner: string): ParsedWikilink | null {
  const trimmed = inner.trim();
  if (!trimmed) return null;

  const pipeIdx = trimmed.indexOf('|');
  const targetPart = (pipeIdx >= 0 ? trimmed.slice(0, pipeIdx) : trimmed).trim();
  const alias = (pipeIdx >= 0 ? trimmed.slice(pipeIdx + 1) : '').trim();

  const hashIdx = targetPart.indexOf('#');
  const notePath = (hashIdx >= 0 ? targetPart.slice(0, hashIdx) : targetPart).trim();
  const heading = (hashIdx >= 0 ? targetPart.slice(hashIdx + 1) : '').trim();
  if (!notePath) return null;

  const segments = notePath.split('/');
  const noteName = (segments[segments.length - 1] || notePath).trim();

  return {
    raw: `[[${trimmed}]]`,
    linkTarget: targetPart,
    notePath,
    noteName,
    heading,
    alias,
  };
}

export {
  REVIEW_FLAG_RE,
  hasReviewFlag,
  parseSingleWikilink,
  slugify,
};
