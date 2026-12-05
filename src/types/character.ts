export type RaceId = 'man' | 'elf' | 'dwarf' | 'orc' | 'istari';

export type BaseAttributeId =
  | 'might'
  | 'agility'
  | 'endurance'
  | 'intellect'
  | 'spirit'
  | 'presence';

export type SkillId =
  | 'blades'
  | 'archery'
  | 'tactics'
  | 'lore'
  | 'persuasion'
  | 'stealth'
  | 'survival'
  | 'craft'
  | 'intimidation';

export type LifespanCategory =
  | 'mortal_short'
  | 'mortal_numenorean'
  | 'long_lived_dwarven'
  | 'immortal_elven'
  | 'ageless_maia';

export interface LifespanProfile {
  category: LifespanCategory;
  label: string;
  description: string;
  startingAgeMin: number;
  startingAgeMax: number;
  expectedMaxAge: number | null; // null indicates ageless/immortal
  agesInSimulation: boolean;
}

export interface RacialSpecialAttribute {
  id: string;
  name: string;
  description: string;
  startingValue: number;
  maxValue: number;
}

export interface OriginDefinition {
  id: string;
  name: string;
  allowedRaces: RaceId[];
  summary: string;
  loreDetail: string;
  attributeBonuses: Partial<Record<BaseAttributeId, number>>;
  skillBonuses: Partial<Record<SkillId, number>>;
  startingSilver: number;
  startingItemIds: string[];
  allowedStartTileIds: string[];
  preferredAllegianceIds: string[];
}

export interface AllegianceDefinition {
  id: string;
  name: string;
  factionId: string | null; // null if independent/unaligned
  allowedRaces: RaceId[];
  summary: string;
  startingReputationOffset: number;
}

export interface RaceDefinition {
  id: RaceId;
  name: string;
  pluralName: string;
  tagline: string;
  loreSummary: string;
  lifespan: LifespanProfile;
  baseAttributes: Record<BaseAttributeId, number>;
  attributeCaps: Record<BaseAttributeId, number>;
  /**
   * Races do not share identical capabilities: each race has its own distinct
   * racial attribute(s) and inherent traits.
   */
  specialAttribute: RacialSpecialAttribute;
  availableAttributeIds: BaseAttributeId[];
  racialTraits: string[];
  skillAffinities: SkillId[];
  dietAndRestNote: string;
}

export interface PlayerVitals {
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  morale: number;
  maxMorale: number;
  rations: number;
  silver: number;
}

export interface PlayerEquipmentSlots {
  mainHand: string | null;
  offHand: string | null;
  armor: string | null;
  cloak: string | null;
  accessory: string | null;
}

export interface PlayerCharacter {
  name: string;
  raceId: RaceId;
  originId: string;
  allegianceId: string;
  ageYears: number;
  attributes: Record<BaseAttributeId, number>;
  specialAttributeValue: number;
  skills: Record<SkillId, number>;
  vitals: PlayerVitals;
  equipped: PlayerEquipmentSlots;
  renown: number;
  wounds: string[];
  // Hooks prepared for future milestones
  companionIds: string[];
  commandCapacity: number;
  foundedRealmId: string | null;
}
