export type JournalEntryCategory =
  | 'chronicle'
  | 'travel'
  | 'encounter'
  | 'world_event'
  | 'camp'
  | 'trade';

export interface JournalEntry {
  id: string;
  dateLabel: string;
  title: string;
  body: string;
  category: JournalEntryCategory;
}

export type EncounterKind =
  | 'merchant'
  | 'travelers'
  | 'patrol'
  | 'hostile_band'
  | 'landmark_omen';

export interface EncounterChoice {
  id: string;
  label: string;
  detail: string;
  requiresSkill?: string;
  silverCost?: number;
}

export interface ActiveEncounter {
  id: string;
  kind: EncounterKind;
  title: string;
  description: string;
  turnCount: number;
  opponentName: string;
  opponentFactionId: string | null;
  opponentStrength: number;
  opponentMorale: number;
  merchantItemIds?: string[];
  resolved: boolean;
  choices: EncounterChoice[];
}
