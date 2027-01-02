import {
  buildPcbRibbonStrands,
  buildPcbTracePoints,
} from '../layout/geometry/build-pcb-trace.ts';

import { getCyberpunkTrunkRibbonProfile } from './cyberpunk-status.ts';
import type {
  ActiveQuestHaloOptions,
  CompletedQuestHaloOptions,
  OuterOrbitBackdropOptions,
  QuestTetherRenderOptions,
  TopicHubDecorationsOptions,
  TrunkConnectorRenderOptions,
} from './theme-types.ts';

function buildCyberpunkOuterOrbitBackdrop({
  outerOrbitR,
  completedRimR,
  highlightOuterOrbit,
  isTopicFocused,
  outerOrbitArcId,
}: OuterOrbitBackdropOptions): string {
  const strokeWidth = highlightOuterOrbit ? 2.2 : 1.3;
  const ringOpacity = highlightOuterOrbit ? 0.85 : isTopicFocused ? 0.16 : 0.35;
  const rimOpacity = highlightOuterOrbit ? 0.55 : isTopicFocused ? 0.1 : 0.24;
  const labelOpacity = highlightOuterOrbit ? 0.95 : isTopicFocused ? 0.2 : 0.5;
  const ticks = buildOrbitCoordinateTicks(outerOrbitR, ringOpacity);

  const secondaryRim =
    completedRimR > outerOrbitR
      ? `<circle cx="0" cy="0" r="${completedRimR}" fill="none" stroke="#9ece6a" stroke-width="1.1" stroke-dasharray="2,16" opacity="${rimOpacity}"/>`
      : '';

  return `
    <g pointer-events="none">
      <circle cx="0" cy="0" r="${outerOrbitR}" fill="none" stroke="#2ac3de" stroke-width="${strokeWidth}" stroke-dasharray="10,12" opacity="${ringOpacity}"/>
      ${secondaryRim}
      ${ticks}
      <text fill="#7dcfff" opacity="${labelOpacity}" font-family="'Nexus JetBrains Mono', 'JetBrains Mono', monospace" font-size="15" letter-spacing="6">
        <textPath href="#${outerOrbitArcId}" startOffset="50%" text-anchor="middle">OUTER ORBIT // SIDE QUESTS</textPath>
      </text>
    </g>
  `;
}

function buildOrbitCoordinateTicks(radius: number, opacity: number): string {
  const tickCount = 24;
  const parts: string[] = [];

  for (let i = 0; i < tickCount; i++) {
    const angle = (i / tickCount) * Math.PI * 2;
    const isMajor = i % 6 === 0;
    const inner = radius - (isMajor ? 10 : 5);
    const outer = radius + (isMajor ? 10 : 5);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    parts.push(
      `<line x1="${(cos * inner).toFixed(1)}" y1="${(sin * inner).toFixed(1)}" x2="${(cos * outer).toFixed(1)}" y2="${(sin * outer).toFixed(1)}" stroke="#2ac3de" stroke-width="${isMajor ? 1.4 : 0.9}" opacity="${(opacity * (isMajor ? 0.9 : 0.55)).toFixed(2)}"/>`,
    );
  }

  return parts.join('');
}

function buildCyberpunkTrunkConnector({
  from,
  to,
  color,
  strokeWidth,
  baseOpacity,
  dashArray,
  filterAttr,
}: TrunkConnectorRenderOptions): string {
  const profile = getCyberpunkTrunkRibbonProfile();
  const ribbon = buildPcbRibbonStrands({ from, to, offsets: profile.offsets });

  const backing = `<polyline class="cr-pcb-trace" points="${ribbon.center}" fill="none" stroke="#16161e" stroke-width="${profile.backingWidth}" stroke-linejoin="miter" stroke-opacity="${(baseOpacity * 0.65).toFixed(2)}"/>`;
  const wires = ribbon.strands
    .map((points, idx) => {
      const opacity = Math.min(1, baseOpacity * (profile.weights[idx] ?? 1)).toFixed(2);
      const dashAttr = dashArray ? `stroke-dasharray="${dashArray}"` : '';
      return `<polyline class="cr-pcb-trace" points="${points}" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linejoin="miter" ${dashAttr} stroke-opacity="${opacity}" ${filterAttr}/>`;
    })
    .join('');

  return backing + wires;
}

function buildCyberpunkQuestTether({ from, to, stroke, opacity }: QuestTetherRenderOptions): string {
  const points = buildPcbTracePoints(from, to);

  return `<polyline class="cr-pcb-trace" points="${points}" fill="none" stroke="${stroke}" stroke-width="1.6" stroke-dasharray="6,7" stroke-opacity="${opacity}"/>`;
}

function buildCyberpunkTopicHubDecorations({
  width,
  borderColor,
  hasReview,
}: TopicHubDecorationsOptions): string {
  return `
    <g fill="${borderColor}" opacity="${hasReview ? 0.78 : 0.45}" pointer-events="none">
      <rect x="${-width / 2 - 4}" y="-14" width="4" height="3" />
      <rect x="${-width / 2 - 4}" y="-6" width="4" height="3" />
      <rect x="${-width / 2 - 4}" y="2" width="4" height="3" />
      <rect x="${width / 2}" y="-14" width="4" height="3" />
      <rect x="${width / 2}" y="-6" width="4" height="3" />
      <rect x="${width / 2}" y="2" width="4" height="3" />
    </g>
  `;
}

function buildCyberpunkActiveQuestHalo({ accentColor, isNew }: ActiveQuestHaloOptions): string {
  const groupOpacity = isNew ? 0.35 : 0.72;

  return `
    <g pointer-events="none" opacity="${groupOpacity}">
      <ellipse cx="0" cy="0" rx="54" ry="30" transform="rotate(-22)" fill="none" stroke="${accentColor}" stroke-width="1" stroke-dasharray="2,5.5" stroke-opacity="0.55"/>
      <path d="M -56,-29 Q -56,-24 -51,-24 Q -56,-24 -56,-19 Q -56,-24 -61,-24 Q -56,-24 -56,-29 Z" fill="${accentColor}" opacity="0.78"/>
      <path d="M 59,-11.5 Q 59,-8 62.5,-8 Q 59,-8 59,-4.5 Q 59,-8 55.5,-8 Q 59,-8 59,-11.5 Z" fill="${accentColor}" opacity="0.68"/>
      <circle cx="-64" cy="18" r="1.2" fill="${accentColor}" opacity="0.48"/>
      <circle cx="66" cy="-26" r="1.2" fill="${accentColor}" opacity="0.48"/>
      <circle cx="52" cy="24" r="1.2" fill="${accentColor}" opacity="0.52"/>
      <circle cx="-42" cy="-34" r="1.1" fill="${accentColor}" opacity="0.45"/>
    </g>
  `;
}

function buildCyberpunkCompletedQuestHalo({
  accentColor,
  secondaryColor,
}: CompletedQuestHaloOptions): string {
  return `
    <g pointer-events="none">
      <ellipse cx="0" cy="0" rx="50" ry="17" transform="rotate(-30)" fill="none" stroke="${accentColor}" stroke-width="1.15" stroke-opacity="0.48"/>
      <ellipse cx="0" cy="0" rx="50" ry="17" transform="rotate(30)" fill="none" stroke="${secondaryColor}" stroke-width="1.05" stroke-dasharray="5,5" stroke-opacity="0.42"/>
      <circle class="cr-orbit-dot" cx="43.3" cy="-25" r="2.8" fill="${accentColor}"/>
      <circle class="cr-orbit-dot" cx="-43.3" cy="-25" r="2.4" fill="${secondaryColor}"/>
    </g>
  `;
}

export {
  buildCyberpunkActiveQuestHalo,
  buildCyberpunkCompletedQuestHalo,
  buildCyberpunkOuterOrbitBackdrop,
  buildCyberpunkQuestTether,
  buildCyberpunkTopicHubDecorations,
  buildCyberpunkTrunkConnector,
};
