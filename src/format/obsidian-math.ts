import type { TokenizerAndRendererExtension, Tokens } from 'marked';

import { escapeHtml } from './markdown-safe-helpers.ts';

interface MathToken extends Tokens.Generic {
  type: 'blockMath' | 'inlineMath';
  raw: string;
  expr: string;
}

const LATEX_SYMBOLS: Record<string, string> = {
  times: '×',
  cdot: '·',
  div: '÷',
  pm: '±',
  mp: '∓',
  le: '≤',
  leq: '≤',
  ge: '≥',
  geq: '≥',
  ne: '≠',
  neq: '≠',
  approx: '≈',
  equiv: '≡',
  to: '→',
  rightarrow: '→',
  leftarrow: '←',
  leftrightarrow: '↔',
  Rightarrow: '⇒',
  Leftarrow: '⇐',
  infty: '∞',
  sum: '∑',
  prod: '∏',
  sqrt: '√',
  partial: '∂',
  in: '∈',
  notin: '∉',
  subset: '⊂',
  subseteq: '⊆',
  cup: '∪',
  cap: '∩',
  land: '∧',
  lor: '∨',
  neg: '¬',
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  Delta: 'Δ',
  epsilon: 'ε',
  theta: 'θ',
  Theta: 'Θ',
  lambda: 'λ',
  mu: 'μ',
  pi: 'π',
  sigma: 'σ',
  Sigma: 'Σ',
  phi: 'φ',
  omega: 'ω',
  Omega: 'Ω',
  ldots: '…',
  dots: '…',
};

const BLOCK_MATH_RE = /^\$\$\n?([\s\S]+?)\n?\$\$(?:\n|$)/;
const INLINE_MATH_RE = /^\$(?!\$)(?!\s)([^$\n]+?)(?<!\s)\$(?!\d)/;

const blockMathExtension: TokenizerAndRendererExtension = {
  name: 'blockMath',
  level: 'block',
  start(src: string) {
    return src.indexOf('$$');
  },
  tokenizer(src: string): MathToken | undefined {
    const match = BLOCK_MATH_RE.exec(src);
    if (!match) return undefined;

    return { type: 'blockMath', raw: match[0], expr: match[1].trim() };
  },
  renderer(token) {
    return `<div class="cr-math-block">${formatLatexToHtml(String(token.expr ?? ''))}</div>\n`;
  },
};

const inlineMathExtension: TokenizerAndRendererExtension = {
  name: 'inlineMath',
  level: 'inline',
  start(src: string) {
    return src.indexOf('$');
  },
  tokenizer(src: string): MathToken | undefined {
    const match = INLINE_MATH_RE.exec(src);
    if (!match) return undefined;
    const expr = match[1].trim();
    // Skip plain currency ranges like `$100 to $200`
    if (/^\d[\d,.]*(?:\s+\w|$)/.test(expr) && !/[=^_\\+\-*/<>]/.test(expr)) {
      return undefined;
    }

    return { type: 'inlineMath', raw: match[0], expr };
  },
  renderer(token) {
    return `<span class="cr-math-inline">${formatLatexToHtml(String(token.expr ?? ''))}</span>`;
  },
};

/**
 * Lightweight, strictly escaped LaTeX-to-HTML formatter for standalone preview.
 * Handles common operators, Greek symbols, `\frac`, `\text`, and `^`/`_` scripts.
 */
function formatLatexToHtml(expr: string): string {
  let out = escapeHtml(expr);

  out = out.replace(/\\(?:text|mathrm|mathbf|mathit|operatorname)\{([^{}]+)\}/g, '$1');
  out = out.replace(
    /\\frac\{([^{}]+)\}\{([^{}]+)\}/g,
    '<span class="cr-math-frac"><span>$1</span><span>$2</span></span>',
  );
  out = out.replace(/\\([a-zA-Z]+)/g, (_, cmd: string) => LATEX_SYMBOLS[cmd] ?? cmd);
  out = out.replace(/\\[,;:! ]/g, ' ');
  out = out.replace(/\^\{([^{}]+)\}/g, '<sup>$1</sup>');
  out = out.replace(/\^([a-zA-Z0-9])/g, '<sup>$1</sup>');
  out = out.replace(/_\{([^{}]+)\}/g, '<sub>$1</sub>');
  out = out.replace(/_([a-zA-Z0-9])/g, '<sub>$1</sub>');

  return out;
}

const obsidianMathExtensions: TokenizerAndRendererExtension[] = [
  blockMathExtension,
  inlineMathExtension,
];

export { formatLatexToHtml, obsidianMathExtensions };
