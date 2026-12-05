import { ALLEGIANCES, ORIGINS, RACES, SKILL_LABELS } from '../data/races';
import {
  BaseAttributeId,
  PlayerCharacter,
  RaceId,
  SkillId,
} from '../types/character';
import { InventoryItem } from '../types/inventory';

export interface CharacterCreationInput {
  name: string;
  raceId: RaceId;
  originId: string;
  allegianceId: string;
  startTileId: string;
  ageYears: number;
  attributePointsSpent: Partial<Record<BaseAttributeId, number>>;
}

export function getAttributeModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

export function formatModifier(mod: number): string {
  return mod >= 0 ? `+${mod}` : `${mod}`;
}

export function buildNewCharacter(input: CharacterCreationInput): {
  player: PlayerCharacter;
  startingInventory: InventoryItem[];
} {
  const race = RACES[input.raceId];
  const origin = ORIGINS.find((o) => o.id === input.originId) ?? ORIGINS[0];
  const allegiance = ALLEGIANCES.find((a) => a.id === input.allegianceId) ?? ALLEGIANCES[0];

  const attributes: Record<BaseAttributeId, number> = { ...race.baseAttributes };

  // Apply origin bonuses
  (Object.keys(origin.attributeBonuses) as BaseAttributeId[]).forEach((attr) => {
    attributes[attr] = Math.min(
      race.attributeCaps[attr],
      attributes[attr] + (origin.attributeBonuses[attr] ?? 0)
    );
  });

  // Apply player point allocations only for race-allowed attributes
  race.availableAttributeIds.forEach((attr) => {
    const bonus = Math.max(0, input.attributePointsSpent[attr] ?? 0);
    attributes[attr] = Math.min(race.attributeCaps[attr], attributes[attr] + bonus);
  });

  const skills: Record<SkillId, number> = {
    blades: 0,
    archery: 0,
    tactics: 0,
    lore: 0,
    persuasion: 0,
    stealth: 0,
    survival: 0,
    craft: 0,
    intimidation: 0,
  };

  race.skillAffinities.forEach((sk) => {
    skills[sk] += 1;
  });

  (Object.keys(origin.skillBonuses) as SkillId[]).forEach((sk) => {
    skills[sk] += origin.skillBonuses[sk] ?? 0;
  });

  const maxHealth = 22 + attributes.endurance * 2 + (input.raceId === 'dwarf' ? 6 : 0);
  const maxStamina = 18 + attributes.endurance + attributes.agility;
  const maxMorale = 20 + attributes.spirit + race.specialAttribute.startingValue;

  const startingInventory: InventoryItem[] = origin.startingItemIds.map((itemId) => ({
    itemId,
    quantity: 1,
  }));

  // Auto-equip first matching weapon, armor, cloak, shield, accessory from starting kit
  const equipped: PlayerCharacter['equipped'] = {
    mainHand: null,
    offHand: null,
    armor: null,
    cloak: null,
    accessory: null,
  };

  const player: PlayerCharacter = {
    name: input.name.trim() || 'Unnamed Wanderer',
    raceId: input.raceId,
    originId: origin.id,
    allegianceId: allegiance.id,
    ageYears: input.ageYears,
    attributes,
    specialAttributeValue: race.specialAttribute.startingValue,
    skills,
    vitals: {
      health: maxHealth,
      maxHealth,
      stamina: maxStamina,
      maxStamina,
      morale: maxMorale,
      maxMorale,
      rations: input.raceId === 'elf' ? 5 : 4,
      silver: origin.startingSilver,
    },
    equipped,
    renown: 5,
    wounds: [],
    companionIds: [],
    commandCapacity: Math.max(10, attributes.presence * 5 + skills.tactics * 10),
    foundedRealmId: null,
  };

  return { player, startingInventory };
}

export function performSkillCheck(
  player: PlayerCharacter,
  skillId: SkillId,
  difficultyClass: number
): {
  roll: number;
  total: number;
  modifier: number;
  success: boolean;
} {
  const governingAttr = SKILL_LABELS[skillId].governingAttr;
  const attrMod = getAttributeModifier(player.attributes[governingAttr]);
  const skillRank = player.skills[skillId] ?? 0;
  const specialBonus = Math.floor((player.specialAttributeValue - 12) / 3);
  const modifier = attrMod + skillRank + Math.max(0, specialBonus);
  const roll = Math.floor(Math.random() * 20) + 1;
  const total = roll + modifier;
  return {
    roll,
    total,
    modifier,
    success: total >= difficultyClass,
  };
}

export function applyYearsPassedToCharacter(
  player: PlayerCharacter,
  yearsPassed: number
): { updatedPlayer: PlayerCharacter; agingNote: string | null } {
  if (yearsPassed <= 0) return { updatedPlayer: player, agingNote: null };
  const race = RACES[player.raceId];
  if (!race.lifespan.agesInSimulation) {
    return {
      updatedPlayer: {
        ...player,
        ageYears: player.ageYears + yearsPassed,
      },
      agingNote: null,
    };
  }

  const nextAge = player.ageYears + yearsPassed;
  const expectedMax = race.lifespan.expectedMaxAge ?? 120;
  if (nextAge >= expectedMax * 0.85 && player.ageYears < expectedMax * 0.85) {
    return {
      updatedPlayer: {
        ...player,
        ageYears: nextAge,
      },
      agingNote: `The passage of years weighs upon ${player.name} (${nextAge} years of age).`,
    };
  }

  return {
    updatedPlayer: {
      ...player,
      ageYears: nextAge,
    },
    agingNote: null,
  };
}
