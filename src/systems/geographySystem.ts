import {
  InternalGridCoord,
  RegionId,
  RouteOption,
  TerrainType,
  WorldTile,
} from '../types/geography';
import { WorldClock } from '../types/time';

/**
 * Legacy passage map retained strictly as a migration fallback for v1 save files
 * whose tiles did not yet store `connectedTileIds`. New tiles define
 * `connectedTileIds` directly in world data.
 */
export const LEGACY_GEOGRAPHIC_PASSAGES: Record<string, string[]> = {
  grey_havens: ['belegost_ruins', 'annuminas', 'bree_settlement'],
  belegost_ruins: ['grey_havens', 'annuminas'],
  annuminas: ['grey_havens', 'belegost_ruins', 'fornost_heights', 'bree_settlement'],
  fornost_heights: ['annuminas', 'bree_settlement', 'amon_sul_hills'],
  bree_settlement: [
    'grey_havens',
    'annuminas',
    'fornost_heights',
    'amon_sul_hills',
    'eregion_wastes',
    'tharbad_crossing',
  ],
  amon_sul_hills: ['fornost_heights', 'bree_settlement', 'imladris', 'eregion_wastes'],
  imladris: ['amon_sul_hills', 'eregion_wastes', 'khazad_dum'],
  eregion_wastes: [
    'bree_settlement',
    'amon_sul_hills',
    'imladris',
    'khazad_dum',
    'tharbad_crossing',
  ],
  khazad_dum: ['imladris', 'eregion_wastes', 'lorien_borders'],
  lorien_borders: ['khazad_dum', 'dagorlad_plain', 'osgiliath_ford'],
  tharbad_crossing: ['bree_settlement', 'eregion_wastes', 'osgiliath_ford', 'pelargir'],
  osgiliath_ford: [
    'tharbad_crossing',
    'lorien_borders',
    'pelargir',
    'dagorlad_plain',
    'udun_gates',
  ],
  pelargir: ['tharbad_crossing', 'osgiliath_ford', 'umbar_coast'],
  umbar_coast: ['pelargir'],
  dagorlad_plain: ['lorien_borders', 'osgiliath_ford', 'udun_gates'],
  udun_gates: ['dagorlad_plain', 'osgiliath_ford', 'barad_dur_marches'],
  barad_dur_marches: ['udun_gates'],
};

export const TERRAIN_LABELS: Record<TerrainType, string> = {
  coastal_haven: 'Coastal Haven',
  plains: 'Open Plains',
  forest: 'Deep Woodland',
  hills: 'Upland Downs',
  mountains: 'High Mountains',
  marsh: 'River Fens',
  river_valley: 'River Valley',
  ash_waste: 'Volcanic Wastes',
};

const VALID_TERRAINS = new Set<TerrainType>(Object.keys(TERRAIN_LABELS) as TerrainType[]);
const VALID_REGIONS = new Set<RegionId>([
  'lindon',
  'eriador',
  'rhovanion_west',
  'gondor_vales',
  'harondor_coast',
  'mordor_marches',
]);

function getInternalDistance(a: InternalGridCoord, b: InternalGridCoord): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function getCompassBearingText(from: InternalGridCoord, to: InternalGridCoord): string {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const vertical = dy < -0.35 ? 'North' : dy > 0.35 ? 'South' : '';
  const horizontal = dx > 0.35 ? 'East' : dx < -0.35 ? 'West' : '';
  if (vertical && horizontal) return `${vertical}-${horizontal}`;
  return vertical || horizontal || 'Nearby';
}

export function getNeighborTileIds(
  tileId: string,
  tiles?: Record<string, WorldTile>
): string[] {
  const tile = tiles?.[tileId];
  const rawNeighbors =
    tile?.connectedTileIds && tile.connectedTileIds.length > 0
      ? tile.connectedTileIds
      : LEGACY_GEOGRAPHIC_PASSAGES[tileId] ?? [];

  const unique = Array.from(new Set(rawNeighbors)).filter((id) => id !== tileId);
  if (!tiles) return unique;
  return unique.filter((id) => Boolean(tiles[id]));
}

export function validateWorldGeography(tiles: Record<string, WorldTile>): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  for (const tile of Object.values(tiles)) {
    if (!VALID_TERRAINS.has(tile.terrain)) {
      errors.push(`Tile "${tile.id}" has invalid terrain "${String(tile.terrain)}".`);
    }
    if (!VALID_REGIONS.has(tile.regionId) || !tile.regionName.trim()) {
      errors.push(`Tile "${tile.id}" has invalid region metadata.`);
    }
    if (
      !tile.coord ||
      !Number.isFinite(tile.coord.x) ||
      !Number.isFinite(tile.coord.y)
    ) {
      errors.push(`Tile "${tile.id}" has invalid internal coordinates.`);
    }
    const rawConnections =
      tile.connectedTileIds ?? LEGACY_GEOGRAPHIC_PASSAGES[tile.id] ?? [];
    for (const neighborId of rawConnections) {
      if (neighborId === tile.id) {
        errors.push(`Tile "${tile.id}" connects to itself.`);
        continue;
      }
      const neighbor = tiles[neighborId];
      if (!neighbor) {
        errors.push(`Tile "${tile.id}" references nonexistent neighbor "${neighborId}".`);
        continue;
      }
      const reverse =
        neighbor.connectedTileIds ?? LEGACY_GEOGRAPHIC_PASSAGES[neighbor.id] ?? [];
      if (!reverse.includes(tile.id)) {
        errors.push(
          `Asymmetric passage between "${tile.id}" and "${neighborId}".`
        );
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

function getDangerLabel(danger: number): RouteOption['dangerAssessment'] {
  if (danger <= 2) return 'Safe';
  if (danger <= 4) return 'Guarded';
  if (danger <= 7) return 'Watchful';
  return 'Perilous';
}

export function getAvailableRoutes(
  tiles: Record<string, WorldTile>,
  currentTileId: string,
  weather?: WorldClock['weather']
): RouteOption[] {
  const current = tiles[currentTileId];
  if (!current) return [];

  const neighborIds = getNeighborTileIds(currentTileId, tiles);
  return neighborIds
    .map((id) => tiles[id])
    .filter((t): t is WorldTile => Boolean(t))
    .map((target) => {
      const dist = Math.max(0.5, getInternalDistance(current.coord, target.coord));
      const bothRoads = current.hasRoad && target.hasRoad;
      const roadQuality: RouteOption['roadQuality'] = bothRoads
        ? 'paved_road'
        : current.hasRoad || target.hasRoad
          ? 'track'
          : 'wilderness';

      const terrainFactor =
        target.terrain === 'mountains'
          ? 1.5
          : target.terrain === 'marsh' || target.terrain === 'ash_waste'
            ? 1.35
            : target.terrain === 'forest'
              ? 1.15
              : 1.0;

      const roadFactor =
        roadQuality === 'paved_road' ? 0.78 : roadQuality === 'track' ? 1.0 : 1.3;
      const riverPenalty = target.hasRiver && !bothRoads ? 1.12 : 1.0;
      const elevationGain = Math.max(0, target.elevationMeters - current.elevationMeters);
      const climbPenalty = elevationGain >= 400 ? 1.18 : elevationGain >= 200 ? 1.08 : 1.0;
      const weatherPenalty =
        weather === 'Gale' ? 1.15 : weather === 'Rain' || weather === 'Ash Haze' ? 1.08 : 1.0;

      const travelHours = Math.max(
        4,
        Math.round(dist * 9 * terrainFactor * roadFactor * riverPenalty * climbPenalty * weatherPenalty)
      );

      const bearing = getCompassBearingText(current.coord, target.coord);
      const pathPhrase =
        roadQuality === 'paved_road'
          ? 'along the old highway'
          : roadQuality === 'track'
            ? 'along worn border trails'
            : 'across untracked ground';

      return {
        targetTileId: target.id,
        targetName: target.name,
        regionName: target.regionName,
        relativeDirection: `${bearing} ${pathPhrase}`,
        terrainLabel: TERRAIN_LABELS[target.terrain] ?? 'Borderlands',
        travelHours,
        roadQuality,
        dangerAssessment: getDangerLabel(target.dangerLevel),
        discovered: target.discovered,
      };
    });
}

export function getRegionBannerImage(tile: WorldTile): string {
  if (tile.terrain === 'ash_waste' || tile.regionId === 'mordor_marches') {
    return '/src/assets/images/region_shadow_lands_1796438832172.jpg';
  }
  if (tile.terrain === 'coastal_haven' || tile.regionId === 'lindon') {
    return '/src/assets/images/region_coastal_haven_1796438830591.jpg';
  }
  return '/src/assets/images/region_eastern_wilds_1796438832100.jpg';
}

export function findNextStepTowardTile(
  tiles: Record<string, WorldTile>,
  fromTileId: string,
  targetTileId: string
): string | null {
  if (!tiles[fromTileId] || !tiles[targetTileId] || fromTileId === targetTileId) {
    return null;
  }

  const neighbors = getNeighborTileIds(fromTileId, tiles);
  if (neighbors.length === 0) return null;

  // Breadth-first search over data-driven geographic passages
  const queue: string[][] = [[fromTileId]];
  const visited = new Set<string>([fromTileId]);
  while (queue.length > 0) {
    const path = queue.shift()!;
    const last = path[path.length - 1];
    if (last === targetTileId) {
      return path[1] ?? null;
    }
    for (const next of getNeighborTileIds(last, tiles)) {
      if (!visited.has(next) && tiles[next]) {
        visited.add(next);
        queue.push([...path, next]);
      }
    }
  }

  return null;
}
