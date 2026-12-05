import { RACES } from '../data/races';
import { SaveSlotMetadata, WorldState } from '../types/worldState';
import { formatShortDate } from './timeSystem';

const STORAGE_PREFIX = 'apexeal_sa_rpg_slot_';
const AUTOSAVE_SLOT_ID = 'autosave';
const SLOT_INDEX_KEY = 'apexeal_sa_rpg_index';

function isValidWorldState(candidate: unknown): candidate is WorldState {
  if (!candidate || typeof candidate !== 'object') return false;
  const w = candidate as Partial<WorldState>;
  return (
    typeof w.schemaVersion === 'number' &&
    Boolean(w.clock) &&
    Boolean(w.player) &&
    typeof w.playerTileId === 'string' &&
    Boolean(w.tiles) &&
    Boolean(w.factions) &&
    Boolean(w.settlements)
  );
}

export function listSaveSlots(): SaveSlotMetadata[] {
  try {
    const raw = localStorage.getItem(SLOT_INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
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

  const meta: SaveSlotMetadata = {
    slotId,
    label: label.trim() || `${world.player.name} — ${tileName}`,
    savedAtIso: new Date().toISOString(),
    characterName: world.player.name,
    raceName,
    locationName: tileName,
    inGameDate: formatShortDate(world.clock.date),
  };

  localStorage.setItem(`${STORAGE_PREFIX}${slotId}`, JSON.stringify(world));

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

export function loadWorldFromSlot(slotId: string): WorldState | null {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${slotId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return isValidWorldState(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function loadLatestWorld(): WorldState | null {
  const slots = listSaveSlots();
  if (slots.length === 0) return null;
  return loadWorldFromSlot(slots[0].slotId);
}

export function deleteSaveSlot(slotId: string): void {
  localStorage.removeItem(`${STORAGE_PREFIX}${slotId}`);
  const remaining = listSaveSlots().filter((s) => s.slotId !== slotId);
  writeSaveIndex(remaining);
}

export function exportWorldAsJson(world: WorldState): string {
  return JSON.stringify(world, null, 2);
}

export function importWorldFromJson(jsonText: string): WorldState | null {
  try {
    const parsed = JSON.parse(jsonText);
    return isValidWorldState(parsed) ? parsed : null;
  } catch {
    return null;
  }
}
