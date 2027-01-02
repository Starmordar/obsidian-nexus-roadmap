/**
 * Asymmetric Cyberpunk 2077 notched octagon/diamond for the central core frame.
 */
function buildCyberCoreFramePath(radius: number): string {
  const scale = (ratio: number) => (ratio * radius).toFixed(1);

  return [
    `M ${scale(-0.18)},${scale(-1)}`,
    `L ${scale(0.18)},${scale(-1)}`,
    `L ${scale(0.92)},${scale(-0.26)}`,
    `L ${scale(0.92)},${scale(0.18)}`,
    `L ${scale(0.82)},${scale(0.28)}`,
    `L ${scale(0.82)},${scale(0.41)}`,
    `L ${scale(0.32)},${scale(0.91)}`,
    `L ${scale(0.24)},${scale(0.91)}`,
    `L ${scale(0.16)},${scale(1)}`,
    `L ${scale(-0.18)},${scale(1)}`,
    `L ${scale(-0.92)},${scale(0.26)}`,
    `L ${scale(-0.92)},${scale(-0.18)}`,
    `L ${scale(-0.82)},${scale(-0.28)}`,
    `L ${scale(-0.82)},${scale(-0.41)}`,
    `L ${scale(-0.32)},${scale(-0.91)}`,
    `L ${scale(-0.24)},${scale(-0.91)}`,
    'Z',
  ].join(' ');
}

/**
 * Stepped armored outer socket housing that wraps the central core and docks PCB buses.
 */
function buildCyberCoreHousingPath(radius: number): string {
  const scale = (ratio: number) => (ratio * radius).toFixed(1);

  return [
    `M ${scale(-0.24)},${scale(-1)}`,
    `L ${scale(0.24)},${scale(-1)}`,
    `L ${scale(0.34)},${scale(-0.9)}`,
    `L ${scale(0.44)},${scale(-0.9)}`,
    `L ${scale(0.9)},${scale(-0.44)}`,
    `L ${scale(0.9)},${scale(-0.34)}`,
    `L ${scale(1)},${scale(-0.24)}`,
    `L ${scale(1)},${scale(0.24)}`,
    `L ${scale(0.9)},${scale(0.34)}`,
    `L ${scale(0.9)},${scale(0.44)}`,
    `L ${scale(0.44)},${scale(0.9)}`,
    `L ${scale(0.34)},${scale(0.9)}`,
    `L ${scale(0.24)},${scale(1)}`,
    `L ${scale(-0.24)},${scale(1)}`,
    `L ${scale(-0.34)},${scale(0.9)}`,
    `L ${scale(-0.44)},${scale(0.9)}`,
    `L ${scale(-0.9)},${scale(0.44)}`,
    `L ${scale(-0.9)},${scale(0.34)}`,
    `L ${scale(-1)},${scale(0.24)}`,
    `L ${scale(-1)},${scale(-0.24)}`,
    `L ${scale(-0.9)},${scale(-0.34)}`,
    `L ${scale(-0.9)},${scale(-0.44)}`,
    `L ${scale(-0.44)},${scale(-0.9)}`,
    `L ${scale(-0.34)},${scale(-0.9)}`,
    'Z',
  ].join(' ');
}

export { buildCyberCoreFramePath, buildCyberCoreHousingPath };
