import { ITEMS } from '../data/items';
import { ALLEGIANCES, ORIGINS, RACES, SKILL_LABELS } from '../data/races';
import { INITIAL_TILES } from '../data/worldSeed';
import {
  BaseAttributeId,
  PlayerCharacter,
  RaceId,
  SkillId,
} from '../types/character';
import { InventoryItem } from '../types/inventory';
import { autoEquipStartingGear } from './inventorySystem';

export const ATTRIBUTE_POINT_BUDGET = 6;

export interface CharacterCreationInput {
  name: string;
  raceId: RaceId;
  originId: string;
  allegianceId: string;
  startTileId: string;
  ageYears: number;
  attributePointsSpent: Partial<Record<BaseAttributeId, number>>;
}

export interface CharacterValidationResult {
  valid: boolean;
  errors: string[];
}

export type BuildCharacterResult =
  | {
      ok: true;
      player: PlayerCharacter;
      startingInventory: InventoryItem[];
    }
  | {
      ok: false;
      errors: string[];
    };

export function getAttributeModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

export function formatModifier(mod: number): string {
  return mod >= 0 ? `+${mod}` : `${mod}`;
}

export function validateCharacterCreationInput(
  input: CharacterCreationInput
): CharacterValidationResult {
  const errors: string[] = [];

  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Character creation data is missing.'] };
  }

  const trimmedName = typeof input.name === 'string' ? input.name.trim() : '';
  if (trimmedName.length < 2 || trimmedName.length > 48) {
    errors.push('Character name must be between 2 and 48 characters.');
  }

  const race = RACES[input.raceId];
  if (!race) {
    errors.push(`Unknown playable race: "${String(input.raceId)}".`);
    return { valid: false, errors };
  }

  const origin = ORIGINS.find((o) => o.id === input.originId);
  if (!origin) {
    errors.push(`Unknown background origin: "${String(input.originId)}".`);
  } else if (!origin.allowedRaces.includes(race.id)) {
    errors.push(`Origin "${origin.name}" is not available to ${race.pluralName}.`);
  }

  const allegiance = ALLEGIANCES.find((a) => a.id === input.allegianceId);
  if (!allegiance) {
    errors.push(`Unknown political orientation: "${String(input.allegianceId)}".`);
  } else if (!allegiance.allowedRaces.includes(race.id)) {
    errors.push(`Allegiance "${allegiance.name}" is not available to ${race.pluralName}.`);
  }

  const startTileExists = INITIAL_TILES.some((t) => t.id === input.startTileId);
  if (!startTileExists) {
    errors.push(`Invalid starting location: "${String(input.startTileId)}".`);
  } else if (origin && !origin.allowedStartTileIds.includes(input.startTileId)) {
    errors.push(
      `Starting location "${input.startTileId}" is not permitted for origin "${origin.name}".`
    );
  }

  if (
    typeof input.ageYears !== 'number' ||
    !Number.isFinite(input.ageYears) ||
    !Number.isInteger(input.ageYears)
  ) {
    errors.push('Starting age must be a whole number.');
  } else if (
    input.ageYears < race.lifespan.startingAgeMin ||
    input.ageYears > race.lifespan.startingAgeMax
  ) {
    errors.push(
      `${race.name} starting age must be between ${race.lifespan.startingAgeMin} and ${race.lifespan.startingAgeMax} years.`
    );
  }

  const spentMap = input.attributePointsSpent ?? {};
  let totalPointsSpent = 0;

  for (const [rawAttr, rawVal] of Object.entries(spentMap)) {
    const attr = rawAttr as BaseAttributeId;
    if (!(attr in race.baseAttributes)) {
      errors.push(`Unknown attribute "${rawAttr}".`);
      continue;
    }

    const val = rawVal ?? 0;
    if (typeof val !== 'number' || !Number.isFinite(val) || !Number.isInteger(val)) {
      errors.push(`Attribute allocation for ${attr} must be a whole number.`);
      continue;
    }

    if (val < 0) {
      errors.push(`Attribute allocation for ${attr} cannot be negative.`);
      continue;
    }

    if (val > 0 && !race.availableAttributeIds.includes(attr)) {
      errors.push(`${race.pluralName} cannot allocate bonus points to ${attr}.`);
      continue;
    }

    totalPointsSpent += val;

    if (origin) {
      const baseWithOrigin = race.baseAttributes[attr] + (origin.attributeBonuses[attr] ?? 0);
      if (baseWithOrigin + val > race.attributeCaps[attr]) {
        errors.push(
          `${attr} would exceed the ${race.name} cap of ${race.attributeCaps[attr]}.`
        );
      }
    }
  }

  if (totalPointsSpent > ATTRIBUTE_POINT_BUDGET) {
    errors.push(
      `Allocated ${totalPointsSpent} attribute points, exceeding the budget of ${ATTRIBUTE_POINT_BUDGET}.`
    );
  }

  if (origin) {
    for (const itemId of origin.startingItemIds) {
      if (!ITEMS[itemId]) {
        errors.push(`Origin "${origin.name}" references missing item "${itemId}".`);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function createValidatedCharacter(input: CharacterCreationInput): BuildCharacterResult {
  const validation = validateCharacterCreationInput(input);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors };
  }

  const race = RACES[input.raceId];
  const origin = ORIGINS.find((o) => o.id === input.originId)!;
  const allegiance = ALLEGIANCES.find((a) => a.id === input.allegianceId)!;

  const attributes: Record<BaseAttributeId, number> = { ...race.baseAttributes };

  (Object.keys(origin.attributeBonuses) as BaseAttributeId[]).forEach((attr) => {
    attributes[attr] = Math.min(
      race.attributeCaps[attr],
      attributes[attr] + (origin.attributeBonuses[attr] ?? 0)
    );
  });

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
    if (sk in skills) {
      skills[sk] += 1;
    }
  });

  (Object.keys(origin.skillBonuses) as SkillId[]).forEach((sk) => {
    if (sk in skills) {
      skills[sk] += origin.skillBonuses[sk] ?? 0;
    }
  });

  const maxHealth = 22 + attributes.endurance * 2 + (input.raceId === 'dwarf' ? 6 : 0);
  const maxStamina = 18 + attributes.endurance + attributes.agility;
  const maxMorale = 20 + attributes.spirit + race.specialAttribute.startingValue;

  const startingInventory: InventoryItem[] = origin.startingItemIds
    .filter((itemId) => Boolean(ITEMS[itemId]))
    .map((itemId) => ({
      itemId,
      quantity: 1,
    }));

  const equipped: PlayerCharacter['equipped'] = {
    mainHand: null,
    offHand: null,
    armor: null,
    cloak: null,
    accessory: null,
  };

  const basePlayer: PlayerCharacter = {
    name: input.name.trim(),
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

  const player = autoEquipStartingGear(basePlayer, startingInventory);
  return { ok: true, player, startingInventory };
}

export function buildNewCharacter(input: CharacterCreationInput): {
  player: PlayerCharacter;
  startingInventory: InventoryItem[];
} {
  const result = createValidatedCharacter(input);
  if (!result.ok) {
    throw new Error(`Invalid character creation input: ${result.errors.join(' ')}`);
  }
  return {
    player: result.player,
    startingInventory: result.startingInventory,
  };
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
  if (!Number.isFinite(yearsPassed) || yearsPassed <= 0) {
    return { updatedPlayer: player, agingNote: null };
  }
  const race = RACES[player.raceId];
  if (!race) {
    return { updatedPlayer: player, agingNote: null };
  }

  const wholeYears = Math.floor(yearsPassed);
  if (wholeYears <= 0) {
    return { updatedPlayer: player, agingNote: null };
  }

  if (!race.lifespan.agesInSimulation) {
    return {
      updatedPlayer: {
        ...player,
        ageYears: player.ageYears + wholeYears,
      },
      agingNote: null,
    };
  }

  const nextAge = player.ageYears + wholeYears;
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
