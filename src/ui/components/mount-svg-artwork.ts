import type { Attachment } from 'svelte/attachments';

function createSvgArtworkAttachment(innerSvg: string): Attachment<SVGSVGElement> {
  return svgEl => {
    applySvgContent(svgEl, innerSvg);

    return () => {
      svgEl.replaceChildren();
    };
  };
}

function applySvgContent(svgEl: SVGSVGElement, innerSvg: string): void {
  const parser = new DOMParser();
  const parsedDoc = parser.parseFromString(
    `<svg xmlns="http://www.w3.org/2000/svg">${innerSvg}</svg>`,
    'image/svg+xml',
  );
  const parsedRoot = parsedDoc.documentElement;
  if (parsedRoot.nodeName === 'parsererror') {
    svgEl.replaceChildren();
    return;
  }

  const ownerDoc = svgEl.ownerDocument;
  const importedNodes = Array.from(parsedRoot.childNodes, node => ownerDoc.importNode(node, true));
  svgEl.replaceChildren(...importedNodes);
}

export { createSvgArtworkAttachment };
