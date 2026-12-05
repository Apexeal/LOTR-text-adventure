import { InternalGridCoord, RouteOption, TerrainType, WorldTile } from '../types/geography';

/**
 * Curated geographic connections layered over the internal coordinate grid
 * so mountain ranges (Misty Mountains, Ash Mountains) act as true barriers
 * except through historic passes (Khazad-dum, Udun, Greenway).
 */
const GEOGRAPHIC_PASSAGES: Record<string, string[]> = {
  grey_havens: ['belegost_ruins', 'annuminas', 'bree_settlement'],
  belegost_ruins: ['grey_havens', 'annuminas'],
  annuminas: ['grey_havens', 'belegost_ruins', 'fornost_heights', 'bree_settlement'],
  fornost_heights: ['annuminas', 'bree_settlement', 'amon_sul_hills'],
  bree_settlement: ['grey_havens', 'annuminas', 'fornost_heights', 'amon_sul_hills', 'eregion_wastes', 'tharbad_crossing'],
  amon_sul_hills: ['fornost_heights', 'bree_settlement', 'imladris', 'eregion_wastes'],
  imladris: ['amon_sul_hills', 'eregion_wastes', 'khazad_dum'],
  eregion_wastes: ['bree_settlement', 'amon_sul_hills', 'imladris', 'khazad_dum', 'tharbad_crossing'],
  khazad_dum: ['imladris', 'eregion_wastes', 'lorien_borders'],
  lorien_borders: ['khazad_dum', 'dagorlad_plain', 'osgiliath_ford'],
  tharbad_crossing: ['bree_settlement', 'eregion_wastes', 'osgiliath_ford', 'pelargir'],
  osgiliath_ford: ['tharbad_crossing', 'lorien_borders', 'pelargir', 'dagorlad_plain', 'udun_gates'],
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

export function getNeighborTileIds(tileId: string): string[] {
  return GEOGRAPHIC_PASSAGES[tileId] ?? [];
}

function getDangerLabel(danger: number): RouteOption['dangerAssessment'] {
  if (danger <= 2) return 'Safe';
  if (danger <= 4) return 'Guarded';
  if (danger <= 7) return 'Watchful';
  return 'Perilous';
}

export function getAvailableRoutes(
  tiles: Record<string, WorldTile>,
  currentTileId: string
): RouteOption[] {
  const current = tiles[currentTileId];
  if (!current) return [];

  const neighborIds = getNeighborTileIds(currentTileId);
  return neighborIds
    .map((id) => tiles[id])
    .filter((t): t is WorldTile => Boolean(t))
    .map((target) => {
      const dist = getInternalDistance(current.coord, target.coord);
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

      const roadFactor = roadQuality === 'paved_road' ? 0.78 : roadQuality === 'track' ? 1.0 : 1.3;
      const travelHours = Math.max(4, Math.round(dist * 9 * terrainFactor * roadFactor));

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
        terrainLabel: TERRAIN_LABELS[target.terrain],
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
  if (fromTileId === targetTileId) return null;
  const target = tiles[targetTileId];
  if (!target) return null;

  const neighbors = getNeighborTileIds(fromTileId).filter((id) => tiles[id]);
  if (neighbors.length === 0) return null;

  // Breadth-first search over geographic passages for reliable pathfinding
  const queue: string[][] = [[fromTileId]];
  const visited = new Set<string>([fromTileId]);
  while (queue.length > 0) {
    const path = queue.shift()!;
    const last = path[path.length - 1];
    if (last === targetTileId) {
      return path[1] ?? null;
    }
    for (const next of getNeighborTileIds(last)) {
      if (!visited.has(next) && tiles[next]) {
        visited.add(next);
        queue.push([...path, next]);
      }
    }
  }

  return neighbors[0];
}
