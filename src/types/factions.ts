import { RaceId } from './character';

export type DiplomaticStance = 'allied' | 'friendly' | 'neutral' | 'tense' | 'war';

export interface Faction {
  id: string;
  name: string;
  shortName: string;
  alignmentNote: string;
  leaderName: string;
  leaderTitle: string;
  capitalSettlementId: string | null;
  treasury: number;
  manpower: number;
  warExhaustion: number; // 0..100
  strategicFocus: 'consolidate' | 'fortify' | 'expand' | 'raid' | 'diplomacy';
  stances: Record<string, DiplomaticStance>;
  summary: string;
}

export interface ArmyComposition {
  infantry: number;
  archers: number;
  cavalry: number;
}

export type ArmyMission = 'garrison' | 'patrol' | 'march' | 'raid' | 'siege';

export interface ArmyUnit {
  id: string;
  name: string;
  factionId: string;
  commanderName: string;
  tileId: string;
  targetTileId: string | null;
  mission: ArmyMission;
  composition: ArmyComposition;
  totalStrength: number;
  morale: number; // 0..100
  suppliesDays: number;
  lastMovedHour: number;
}

export interface ImportantNpc {
  id: string;
  name: string;
  title: string;
  raceId: RaceId;
  factionId: string | null;
  locationTileId: string;
  disposition: number; // -100..100
  alive: boolean;
  agenda: string;
  greeting: string;
  councilTopic: string;
  councilResponse: string;
}
