export type ClawPhase =
  | 'IDLE'
  | 'DESCENDING'
  | 'GRABBING'
  | 'LIFTING'
  | 'RETURNING'
  | 'RELEASING';

export type CameraPreset = 'front' | 'top' | 'side' | 'orbit';

export type PrizeCategory = 'Plush' | 'Capsule' | 'Collectible' | 'Retro';

export interface PrizeCatalogItem {
  id: string;
  shapeId?: string;
  name: string;
  category: PrizeCategory;
  rarity: 'Common' | 'Uncommon' | 'Rare' | 'Super Rare';
  points: number;
  accentHex: string;
  weight: number;
  radius: number;
  description: string;
}

export interface MachineDimensions {
  width: number;  // meters (2.4 - 4.6, default 3.3)
  depth: number;  // meters (2.2 - 4.0, default 2.9)
  height: number; // showcase glass height in meters (2.0 - 3.6, default 2.7)
}

export interface MachineItemSlot {
  slotId?: string;
  catalogId: string;
  quantity: number;
  customName?: string;
  customPoints?: number;
  customColorHex?: string;
}

export type CabinetShape = 'standard' | 'cube';

export interface MachineConfig {
  id: string;
  name: string;
  cabinetShape: CabinetShape;
  cubeImageUrl: string;
  clawScale: number;
  clawMaxWidthCm: number;
  allowSwing: boolean;
  inwardThrow: number; // 0 (off) to 100 (max inward toss back into pit)
  gripStrength: number;
  dimensions: MachineDimensions;
  chuteSizeCm: number; // prize drop chute opening side length (15 - 60 cm, default 24)
  prizeScale: number; // uniform plush/prize scale multiplier (0.5 - 2.5, default 1.0)
  backgroundImageUrl: string;
  items: MachineItemSlot[];
  createdAt: number;
}

export interface MoveInput {
  x: number; // -1 (left) to +1 (right)
  z: number; // -1 (back) to +1 (front)
}

export interface ClawOutcome {
  won: boolean;
  slipped: boolean;
  prize: PrizeCatalogItem | null;
}

export interface CollectionRecord {
  counts: Record<string, number>;
  customWonItems?: Record<string, PrizeCatalogItem>;
  totalWon: number;
  attempts: number;
  streak: number;
  bestStreak: number;
  score: number;
}
