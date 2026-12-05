import { RACES } from '../data/races';
import { SaveSlotMetadata, WorldState } from '../types/worldState';
import { LEGACY_GEOGRAPHIC_PASSAGES } from './geographySystem';
import { formatShortDate, repairClockConsistency } from './timeSystem';

const STORAGE_PREFIX = 'apexeal_sa_rpg_slot_';
const AUTOSAVE_SLOT_ID = 'autosave';
const SLOT_INDEX_KEY = 'apexeal_sa_rpg_index';

export const CURRENT_SAVE_SCHEMA_VERSION = 2;

export type LoadWorldResult =
  | {
      ok: true;
      world: WorldState;
      migratedFrom?: number;
    }
  | {
      ok: false;
      error: string;
    };

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function validateAndMigrateWorldState(candidate: unknown): LoadWorldResult {
  if (!isRecord(candidate)) {
    return { ok: false, error: 'Archive data is not a valid world state object.' };
  }

  const rawVersion = candidate.schemaVersion;
  if (typeof rawVersion !== 'number' || !Number.isInteger(rawVersion) || rawVersion < 1) {
    return {
      ok: false,
      error: 'Archive is missing a valid save schema version.',
    };
  }

  if (rawVersion > CURRENT_SAVE_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Archive uses newer schema version v${rawVersion} (supported up to v${CURRENT_SAVE_SCHEMA_VERSION}).`,
    };
  }

  // Deep clone before migrating so callers never mutate parsed object unexpectedly
  const cloned = structuredClone(candidate) as Record<string, unknown>;

  if (!isRecord(cloned.clock) || !isRecord(cloned.clock.date)) {
    return { ok: false, error: 'Archive is missing world clock and calendar data.' };
  }

  if (!isRecord(cloned.player) || typeof cloned.player.raceId !== 'string') {
    return { ok: false, error: 'Archive is missing player character records.' };
  }

  if (!(cloned.player.raceId in RACES)) {
    return {
      ok: false,
      error: `Archive references unsupported playable race "${cloned.player.raceId}".`,
    };
  }

  if (!isRecord(cloned.player.attributes) || !isRecord(cloned.player.vitals)) {
    return { ok: false, error: 'Archive has corrupted player attributes or vitals.' };
  }

  if (typeof cloned.playerTileId !== 'string' || !isRecord(cloned.tiles)) {
    return { ok: false, error: 'Archive is missing world geography or player location.' };
  }

  if (!isRecord(cloned.tiles[cloned.playerTileId])) {
    return {
      ok: false,
      error: `Saved player location "${cloned.playerTileId}" does not exist in world geography.`,
    };
  }

  if (
    !isRecord(cloned.factions) ||
    !isRecord(cloned.settlements) ||
    !isRecord(cloned.landmarks) ||
    !isRecord(cloned.armies) ||
    !isRecord(cloned.npcs)
  ) {
    return {
      ok: false,
      error: 'Archive is missing required faction, settlement, army, or NPC data.',
    };
  }

  if (
    !Array.isArray(cloned.inventory) ||
    !Array.isArray(cloned.journal) ||
    !Array.isArray(cloned.historicalMilestones) ||
    !Array.isArray(cloned.worldEvents)
  ) {
    return {
      ok: false,
      error: 'Archive is missing inventory, journal, or chronicle event records.',
    };
  }

  // Perform v1 -> v2 migration
  const migratedFrom = rawVersion < CURRENT_SAVE_SCHEMA_VERSION ? rawVersion : undefined;
  if (rawVersion === 1) {
    const tiles = cloned.tiles as Record<string, Record<string, unknown>>;
    for (const [tileId, tile] of Object.entries(tiles)) {
      if (!Array.isArray(tile.connectedTileIds)) {
        tile.connectedTileIds = [...(LEGACY_GEOGRAPHIC_PASSAGES[tileId] ?? [])];
      }
    }

    const player = cloned.player as Record<string, unknown>;
    if (!Array.isArray(player.wounds)) player.wounds = [];
    if (!Array.isArray(player.companionIds)) player.companionIds = [];
    if (typeof player.commandCapacity !== 'number') player.commandCapacity = 20;
    if (player.foundedRealmId === undefined) player.foundedRealmId = null;

    if (!isRecord(cloned.playerFactionStanding)) {
      cloned.playerFactionStanding = {};
    }

    cloned.schemaVersion = CURRENT_SAVE_SCHEMA_VERSION;
  }

  const world = cloned as unknown as WorldState;
  world.clock = repairClockConsistency(world.clock);

  return {
    ok: true,
    world,
    migratedFrom,
  };
}

export function migrateWorldState(raw: unknown): LoadWorldResult {
  return validateAndMigrateWorldState(raw);
}

export function listSaveSlots(): SaveSlotMetadata[] {
  try {
    const raw = localStorage.getItem(SLOT_INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (s): s is SaveSlotMetadata =>
        isRecord(s) &&
        typeof s.slotId === 'string' &&
        typeof s.label === 'string' &&
        typeof s.savedAtIso === 'string'
    );
  } catch {
    return [];
  }
}

function writeSaveIndex(slots: SaveSlotMetadata[]): void {
  localStorage.setItem(SLOT_INDEX_KEY, JSON.stringify(slots));
}

export function saveWorldToSlot(
  world: WorldState,
  slotId: string,
  label: string
): SaveSlotMetadata {
  const tileName = world.tiles[world.playerTileId]?.name ?? 'Middle-earth';
  const raceName = RACES[world.player.raceId]?.name ?? 'Wanderer';

  const normalizedWorld: WorldState = {
    ...world,
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
  };

  const meta: SaveSlotMetadata = {
    slotId,
    label: label.trim() || `${world.player.name} — ${tileName}`,
    savedAtIso: new Date().toISOString(),
    characterName: world.player.name,
    raceName,
    locationName: tileName,
    inGameDate: formatShortDate(world.clock.date),
  };

  localStorage.setItem(`${STORAGE_PREFIX}${slotId}`, JSON.stringify(normalizedWorld));

  const existing = listSaveSlots().filter((s) => s.slotId !== slotId);
  const updated = [meta, ...existing].sort((a, b) =>
    b.savedAtIso.localeCompare(a.savedAtIso)
  );
  writeSaveIndex(updated);
  return meta;
}

export function autosaveWorld(world: WorldState): void {
  saveWorldToSlot(world, AUTOSAVE_SLOT_ID, 'Autosave Chronicle');
}

export function loadWorldFromSlotDetailed(slotId: string): LoadWorldResult {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${slotId}`);
    if (!raw) {
      return { ok: false, error: `Save slot "${slotId}" was not found.` };
    }
    const parsed = JSON.parse(raw);
    return validateAndMigrateWorldState(parsed);
  } catch {
    return {
      ok: false,
      error: `Save slot "${slotId}" contains unreadable JSON. Original save data has been preserved.`,
    };
  }
}

export function loadWorldFromSlot(slotId: string): WorldState | null {
  const res = loadWorldFromSlotDetailed(slotId);
  return res.ok ? res.world : null;
}

export function loadLatestWorldDetailed(): LoadWorldResult {
  const slots = listSaveSlots();
  if (slots.length === 0) {
    return { ok: false, error: 'No saved world archives exist.' };
  }
  return loadWorldFromSlotDetailed(slots[0].slotId);
}

export function loadLatestWorld(): WorldState | null {
  const res = loadLatestWorldDetailed();
  return res.ok ? res.world : null;
}

export function deleteSaveSlot(slotId: string): void {
  localStorage.removeItem(`${STORAGE_PREFIX}${slotId}`);
  const remaining = listSaveSlots().filter((s) => s.slotId !== slotId);
  writeSaveIndex(remaining);
}

export function exportWorldAsJson(world: WorldState): string {
  const normalizedWorld: WorldState = {
    ...world,
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
  };
  return JSON.stringify(normalizedWorld, null, 2);
}

export function importWorldFromJsonDetailed(jsonText: string): LoadWorldResult {
  try {
    const parsed = JSON.parse(jsonText);
    return validateAndMigrateWorldState(parsed);
  } catch {
    return {
      ok: false,
      error: 'The imported file is not valid JSON. Your current world was left untouched.',
    };
  }
}

export function importWorldFromJson(jsonText: string): WorldState | null {
  const res = importWorldFromJsonDetailed(jsonText);
  return res.ok ? res.world : null;
}
