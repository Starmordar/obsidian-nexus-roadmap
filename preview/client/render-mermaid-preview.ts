import {
  buildSequenceSvg,
  cleanNodeLabel,
  createSvgEl,
  createSvgText,
  truncate,
} from './render-mermaid-sequence.ts';

interface FlowNode {
  id: string;
  label: string;
}

interface FlowEdge {
  from: string;
  to: string;
  label: string;
  dashed: boolean;
}

const FLOW_EDGE_RE =
  /^([A-Za-z0-9_]+)(?:\s*(?:\["([^"]+)"\]|\[([^\]]+)\]|\{"([^"]+)"\}|\{([^}]+)\}|\("([^"]+)"\)|\(([^)]+)\)))?\s*(-->|-\.->|==>)\s*(?:\|"([^"]+)"\|\s*|\|([^|]+)\|\s*)?([A-Za-z0-9_]+)(?:\s*(?:\["([^"]+)"\]|\[([^\]]+)\]|\{"([^"]+)"\}|\{([^}]+)\}|\("([^"]+)"\)|\(([^)]+)\)))?/;

/**
 * Synchronously hydrates Mermaid `<figure class="cr-mermaid-card">` blocks in
 * standalone browser preview with crisp cyberpunk SVG diagrams (flowchart and
 * sequenceDiagram), falling back gracefully to the collapsible source block.
 */
function hydratePreviewMermaidBlocks(containerEl: HTMLElement): void {
  const doc = containerEl.ownerDocument;
  const cards = containerEl.querySelectorAll<HTMLElement>('figure.cr-mermaid-card');

  for (const card of cards) {
    const source = card.dataset.mermaidSource ?? '';
    const canvas = card.querySelector<HTMLElement>('.cr-mermaid-canvas');
    const sourceDetails = card.querySelector<HTMLDetailsElement>('.cr-mermaid-source');
    if (!source || !canvas) continue;

    const svg = renderMermaidDiagramSvg(doc, source);
    if (!svg) continue;

    canvas.replaceChildren(svg);
    if (sourceDetails) sourceDetails.open = false;
  }
}

function renderMermaidDiagramSvg(doc: Document, source: string): SVGElement | null {
  const lines = source.split('\n').map(line => line.trim()).filter(Boolean);
  const header = lines[0] ?? '';

  if (/^(?:flowchart|graph)\b/i.test(header)) {
    return buildFlowchartSvg(doc, lines.slice(1));
  }
  if (/^sequenceDiagram\b/i.test(header)) {
    return buildSequenceSvg(doc, lines.slice(1));
  }

  return null;
}

function buildFlowchartSvg(doc: Document, lines: string[]): SVGElement | null {
  const nodes = new Map<string, FlowNode>();
  const edges: FlowEdge[] = [];

  for (const line of lines) {
    if (/^(?:subgraph|end|style|classDef|class|linkStyle|%%)\b/i.test(line)) continue;
    const match = FLOW_EDGE_RE.exec(line);
    if (!match) continue;

    const fromId = match[1];
    const fromLabel = cleanNodeLabel(match[2] ?? match[3] ?? match[4] ?? match[5] ?? match[6] ?? match[7] ?? fromId);
    const arrow = match[8];
    const edgeLabel = cleanNodeLabel(match[9] ?? match[10] ?? '');
    const toId = match[11];
    const toLabel = cleanNodeLabel(match[12] ?? match[13] ?? match[14] ?? match[15] ?? match[16] ?? match[17] ?? toId);

    if (!nodes.has(fromId) || fromLabel !== fromId) nodes.set(fromId, { id: fromId, label: fromLabel });
    if (!nodes.has(toId) || toLabel !== toId) nodes.set(toId, { id: toId, label: toLabel });
    edges.push({ from: fromId, to: toId, label: edgeLabel, dashed: arrow.includes('.') });
  }

  const nodeList = Array.from(nodes.values());
  if (nodeList.length === 0) return null;

  const boxW = 240;
  const boxH = 34;
  const gapY = 26;
  const pad = 14;
  const width = boxW + pad * 2;
  const height = pad * 2 + nodeList.length * boxH + Math.max(0, nodeList.length - 1) * gapY;

  const svg = createSvgEl(doc, 'svg', { viewBox: `0 0 ${width} ${height}`, class: 'cr-mermaid-svg' });
  const posById = new Map<string, { x: number; y: number }>();

  nodeList.forEach((node, idx) => {
    const x = pad;
    const y = pad + idx * (boxH + gapY);
    posById.set(node.id, { x, y });
    svg.appendChild(createSvgEl(doc, 'rect', { x, y, width: boxW, height: boxH, rx: 4, fill: '#1f2335', stroke: '#7dcfff', 'stroke-width': 1.2 }));
    svg.appendChild(createSvgText(doc, x + boxW / 2, y + boxH / 2 + 4, truncate(node.label, 34), '#c0caf5', 11));
  });

  for (const edge of edges) {
    const a = posById.get(edge.from);
    const b = posById.get(edge.to);
    if (!a || !b) continue;
    const x1 = a.x + boxW / 2;
    const y1 = a.y + boxH;
    const y2 = b.y;
    svg.appendChild(createSvgEl(doc, 'line', {
      x1, y1, x2: x1, y2,
      stroke: edge.dashed ? '#565f89' : '#2ac3de',
      'stroke-width': 1.2,
      ...(edge.dashed ? { 'stroke-dasharray': '4 3' } : {}),
    }));
    if (edge.label) {
      svg.appendChild(createSvgText(doc, x1 + 6, (y1 + y2) / 2 + 3, truncate(edge.label, 30), '#9ece6a', 9.5, 'start'));
    }
  }

  return svg;
}

export { hydratePreviewMermaidBlocks };
