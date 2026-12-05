export type TerrainType =
  | 'coastal_haven'
  | 'plains'
  | 'forest'
  | 'hills'
  | 'mountains'
  | 'marsh'
  | 'river_valley'
  | 'ash_waste';

export type RegionId =
  | 'lindon'
  | 'eriador'
  | 'rhovanion_west'
  | 'gondor_vales'
  | 'harondor_coast'
  | 'mordor_marches';

/**
 * Internal grid coordinates are strictly hidden from all UI layers.
 * The player experiences Middle-earth exclusively through place names,
 * relative directions, terrain descriptions, and available actions.
 */
export interface InternalGridCoord {
  x: number;
  y: number;
}

export type ResourceType = 'timber' | 'iron' | 'mithril' | 'grain' | 'horses' | 'obsidian' | 'fish';

export interface Settlement {
  id: string;
  name: string;
  tileId: string;
  kind: 'haven' | 'citadel' | 'fortress' | 'town' | 'delving' | 'outpost';
  controllingFactionId: string | null;
  population: number;
  prosperity: number; // 0..100
  unrest: number; // 0..100
  garrisonStrength: number;
  hasMarket: boolean;
  hasTavern: boolean;
  hasForge: boolean;
  rulerNpcId: string | null;
  description: string;
  marketStockItemIds: string[];
  rumors: string[];
}

export interface Landmark {
  id: string;
  name: string;
  tileId: string;
  kind: 'ruin' | 'watchtower' | 'shrine' | 'crossing' | 'gate' | 'vale';
  discovered: boolean;
  searched: boolean;
  description: string;
  hiddenLore: string;
  dangerRating: number; // 1..5
  rewardItemId?: string;
}

export interface WorldTile {
  id: string;
  coord: InternalGridCoord;
  name: string;
  regionId: RegionId;
  regionName: string;
  terrain: TerrainType;
  elevationMeters: number;
  hasRoad: boolean;
  hasRiver: boolean;
  resources: ResourceType[];
  controllingFactionId: string | null;
  dangerLevel: number; // 1..10
  discovered: boolean;
  exploredCount: number;
  settlementId: string | null;
  landmarkId: string | null;
  connectedTileIds?: string[];
  ambientDescription: string;
}

export interface RouteOption {
  targetTileId: string;
  targetName: string;
  regionName: string;
  relativeDirection: string; // e.g., "East along the Great West Road"
  terrainLabel: string;
  travelHours: number;
  roadQuality: 'paved_road' | 'track' | 'wilderness';
  dangerAssessment: 'Safe' | 'Guarded' | 'Watchful' | 'Perilous';
  discovered: boolean;
}
