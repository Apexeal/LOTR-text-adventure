import { PlayerCharacter } from './character';
import { ActiveEncounter, JournalEntry } from './exploration';
import { ArmyUnit, Faction, ImportantNpc } from './factions';
import { Landmark, Settlement, WorldTile } from './geography';
import { InventoryItem } from './inventory';
import { WorldClock } from './time';

export interface HistoricalMilestone {
  id: string;
  triggerYear: number;
  title: string;
  summary: string;
  triggered: boolean;
}

export interface WorldEventLog {
  id: string;
  dateLabel: string;
  headline: string;
  detail: string;
  regionName: string;
}

export interface SaveSlotMetadata {
  slotId: string;
  label: string;
  savedAtIso: string;
  characterName: string;
  raceName: string;
  locationName: string;
  inGameDate: string;
}

export interface WorldState {
  schemaVersion: number;
  campaignId: string;
  createdAtIso: string;
  clock: WorldClock;
  player: PlayerCharacter;
  playerTileId: string;
  inSettlement: boolean;
  inventory: InventoryItem[];
  tiles: Record<string, WorldTile>;
  settlements: Record<string, Settlement>;
  landmarks: Record<string, Landmark>;
  factions: Record<string, Faction>;
  armies: Record<string, ArmyUnit>;
  npcs: Record<string, ImportantNpc>;
  historicalMilestones: HistoricalMilestone[];
  worldEvents: WorldEventLog[];
  journal: JournalEntry[];
  activeEncounter: ActiveEncounter | null;
  playerFactionStanding: Record<string, number>; // -100..100
}
