import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildElementBadgeSvg,
  buildTopicSerial,
  formatTopicShortLabel,
  getElementSymbol,
} from '../src/format/build-element-badge-svg.ts';

describe('build-element-badge-svg', () => {
  it('derives chemistry-element-inspired 2-char symbols for single and multi-word names', () => {
    assert.equal(getElementSymbol('Feedback'), 'Fe');
    assert.equal(getElementSymbol('Random'), 'Ra');
    assert.equal(getElementSymbol('Databases'), 'Da');
    assert.equal(getElementSymbol('System Design'), 'Sd');
    assert.equal(getElementSymbol('Object Storage'), 'Os');
    assert.equal(getElementSymbol('Coding Practice & Take-Homes'), 'Cp');
    assert.equal(getElementSymbol('- Job Market'), 'Jm');
    assert.equal(getElementSymbol('- Overview'), 'Ov');
    assert.equal(getElementSymbol('.agents'), 'Ag');
    assert.equal(getElementSymbol('01 - Architecture'), 'Ar');
    assert.equal(getElementSymbol('X'), 'X');
    assert.equal(getElementSymbol('2026'), '20');
  });

  it('renders an inline 100x100 SVG badge containing the escaped element symbol', () => {
    const svg = buildElementBadgeSvg('Feedback');
    assert.ok(svg.includes('>Fe</text>'));
    assert.ok(svg.includes('currentColor'));

    const escapedSvg = buildElementBadgeSvg('A & B');
    assert.ok(escapedSvg.includes('>Ab</text>'));
  });

  it('produces deterministic cyberpunk serials and bounded short labels', () => {
    const serialA = buildTopicSerial('Feedback');
    const serialB = buildTopicSerial('Feedback');
    assert.equal(serialA, serialB);
    assert.match(serialA, /^FNC_\d{4} \d{4}$/);

    assert.equal(formatTopicShortLabel('API Design'), 'API DESIGN');
    const truncated = formatTopicShortLabel('Authentification & Authorization');
    assert.ok(truncated.length <= 18);
    assert.ok(truncated.endsWith('…'));
  });
});
