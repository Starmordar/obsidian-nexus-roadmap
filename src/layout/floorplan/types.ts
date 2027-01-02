import type { Point2D, RoadmapTopic } from '../../model/roadmap-types.ts';

type CleanSlateRegime = 'KERNEL' | 'DUAL_WING' | 'QUAD_DIE' | 'BACKPLANE';

type WingSide = 'east' | 'west';

type HalfPlane = 'north' | 'south';

type HeightTier = 2 | 1 | 0;

interface ChipletMeasurement {
  cols: number;
  rows: number;
  width: number;
  height: number;
  hasTopFeeder: boolean;
}

interface StructuralModule {
  topic: RoadmapTopic;
  canonicalIndex: number;
  tier: HeightTier;
  expanded: ChipletMeasurement;
  structuralArea: number;
}

interface WingShelfDraft {
  tier: HeightTier;
  items: StructuralModule[];
  width: number;
}

interface PlannedShelfAssignment {
  wing: WingSide;
  halfPlane: HalfPlane;
  shelfIndex: number;
  items: StructuralModule[];
}

interface PlacedModule {
  topic: RoadmapTopic;
  canonicalIndex: number;
  wing: WingSide;
  halfPlane: HalfPlane;
  shelfIndex: number;
  slotIndex: number;
  originX: number;
  originY: number;
  width: number;
  height: number;
  cols: number;
  rows: number;
  isCollapsed: boolean;
  isStub: boolean;
}

interface PlacedShelf {
  wing: WingSide;
  halfPlane: HalfPlane;
  shelfIndex: number;
  hubTopY: number;
  corridorTopY: number;
  busHeight: number;
  shelfHeight: number;
  modules: PlacedModule[];
}

interface FloorplanBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

interface FloorplanResult {
  corePos: Point2D;
  spineHalfW: number;
  modules: PlacedModule[];
  shelves: PlacedShelf[];
  boardBounds: FloorplanBounds;
}

export type {
  ChipletMeasurement,
  CleanSlateRegime,
  FloorplanBounds,
  FloorplanResult,
  HalfPlane,
  HeightTier,
  PlacedModule,
  PlacedShelf,
  PlannedShelfAssignment,
  StructuralModule,
  WingShelfDraft,
  WingSide,
};
