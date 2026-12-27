const SVG_NS = 'http://www.w3.org/2000/svg';

interface SequenceStep {
  kind: 'msg' | 'note';
  from: string;
  to: string;
  text: string;
}

function buildSequenceSvg(doc: Document, lines: string[]): SVGElement | null {
  const participants = new Map<string, string>();
  const steps: SequenceStep[] = [];

  for (const line of lines) {
    const partMatch = /^participant\s+([A-Za-z0-9_]+)(?:\s+as\s+(.+))?$/i.exec(line);
    if (partMatch) {
      participants.set(partMatch[1], cleanNodeLabel(partMatch[2] ?? partMatch[1]));
      continue;
    }
    const noteMatch = /^Note\s+(?:over|left of|right of)\s+([^:]+):\s*(.+)$/i.exec(line);
    if (noteMatch) {
      const target = noteMatch[1].split(',')[0].trim();
      steps.push({ kind: 'note', from: target, to: target, text: cleanNodeLabel(noteMatch[2]) });
      continue;
    }
    const msgMatch = /^([A-Za-z0-9_]+)\s*->>?\s*([A-Za-z0-9_]+)\s*:\s*(.+)$/.exec(line);
    if (msgMatch) {
      if (!participants.has(msgMatch[1])) participants.set(msgMatch[1], msgMatch[1]);
      if (!participants.has(msgMatch[2])) participants.set(msgMatch[2], msgMatch[2]);
      steps.push({ kind: 'msg', from: msgMatch[1], to: msgMatch[2], text: cleanNodeLabel(msgMatch[3]) });
    }
  }

  const ids = Array.from(participants.keys());
  if (ids.length === 0 || steps.length === 0) return null;

  const colW = 110;
  const rowH = 34;
  const width = Math.max(260, ids.length * colW + 24);
  const height = 56 + steps.length * rowH + 16;
  const svg = createSvgEl(doc, 'svg', { viewBox: `0 0 ${width} ${height}`, class: 'cr-mermaid-svg' });
  const xById = new Map<string, number>();

  ids.forEach((id, idx) => {
    const cx = 12 + colW * idx + colW / 2;
    xById.set(id, cx);
    svg.appendChild(createSvgEl(doc, 'rect', { x: cx - 46, y: 10, width: 92, height: 24, rx: 3, fill: '#1f2335', stroke: '#7dcfff', 'stroke-width': 1 }));
    svg.appendChild(createSvgText(doc, cx, 25, truncate(participants.get(id) ?? id, 14), '#c0caf5', 10));
    svg.appendChild(createSvgEl(doc, 'line', { x1: cx, y1: 34, x2: cx, y2: height - 10, stroke: '#3b4261', 'stroke-dasharray': '3 3' }));
  });

  steps.forEach((step, idx) => {
    const y = 58 + idx * rowH;
    const x1 = xById.get(step.from) ?? 40;
    const x2 = xById.get(step.to) ?? x1;
    if (step.kind === 'note') {
      svg.appendChild(createSvgEl(doc, 'rect', { x: 16, y: y - 12, width: width - 32, height: 20, rx: 3, fill: '#24283b', stroke: '#bb9af7', 'stroke-width': 0.9 }));
      svg.appendChild(createSvgText(doc, width / 2, y + 1, truncate(step.text, 48), '#bb9af7', 9.5));
      return;
    }
    svg.appendChild(createSvgEl(doc, 'line', { x1, y1: y, x2, y2: y, stroke: '#7dcfff', 'stroke-width': 1.2 }));
    svg.appendChild(createSvgText(doc, (x1 + x2) / 2, y - 5, truncate(step.text, 30), '#9ece6a', 9.5));
  });

  return svg;
}

function createSvgEl(doc: Document, tag: string, attrs: Record<string, string | number>): SVGElement {
  const el = doc.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));

  return el;
}

function createSvgText(doc: Document, x: number, y: number, text: string, fill: string, size: number, anchor = 'middle'): SVGElement {
  const el = createSvgEl(doc, 'text', { x, y, fill, 'font-size': size, 'text-anchor': anchor, 'font-family': 'JetBrains Mono, monospace' });
  el.textContent = text;

  return el;
}

function cleanNodeLabel(raw: string): string {
  return raw.replace(/<br\s*\/?>/gi, ' · ').replace(/\s+/g, ' ').trim();
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export { buildSequenceSvg, cleanNodeLabel, createSvgEl, createSvgText, truncate };
