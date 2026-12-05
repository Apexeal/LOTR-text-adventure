import { ALLEGIANCES, ORIGINS, RACES } from '../data/races';
import { ITEMS } from '../data/items';
import {
  INITIAL_ARMIES,
  INITIAL_FACTIONS,
  INITIAL_NPCS,
} from '../data/factionsSeed';
import {
  INITIAL_LANDMARKS,
  INITIAL_SETTLEMENTS,
  INITIAL_TILES,
  SECOND_AGE_MILESTONES,
} from '../data/worldSeed';
import { ActiveEncounter, JournalEntry } from '../types/exploration';
import { WorldTile } from '../types/geography';
import { WorldState } from '../types/worldState';
import {
  applyYearsPassedToCharacter,
  CharacterCreationInput,
  createValidatedCharacter,
  performSkillCheck,
} from './characterSystem';
import { simulateWorldTimePassage } from './factionSimulation';
import { getAvailableRoutes, getNeighborTileIds } from './geographySystem';
import {
  addItemToInventory,
  calculateCarryCapacity,
  calculateCarryWeight,
  getEquipmentCombatBonuses,
} from './inventorySystem';
import {
  advanceClockHours,
  advanceTacticalTurn,
  createInitialClock,
  enterTacticalTurns,
  exitTacticalTurns,
  formatSecondAgeDate,
  getTimePhase,
} from './timeSystem';

export const CURRENT_WORLD_SCHEMA_VERSION = 2;

function appendJournal(
  state: WorldState,
  title: string,
  body: string,
  category: JournalEntry['category']
): JournalEntry[] {
  const entry: JournalEntry = {
    id: `jrnl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    dateLabel: formatSecondAgeDate(state.clock.date),
    title,
    body,
    category,
  };
  return [entry, ...state.journal].slice(0, 60);
}

export function createInitialWorldState(input: CharacterCreationInput): WorldState {
  const created = createValidatedCharacter(input);
  if (!created.ok) {
    throw new Error(`Cannot initialize world: ${created.errors.join(' ')}`);
  }

  const { player, startingInventory } = created;

  const tiles: Record<string, WorldTile> = {};
  INITIAL_TILES.forEach((t) => {
    tiles[t.id] = {
      ...t,
      coord: { ...t.coord },
      resources: [...t.resources],
      connectedTileIds: t.connectedTileIds ? [...t.connectedTileIds] : undefined,
    };
  });

  if (!tiles[input.startTileId]) {
    throw new Error(`Invalid starting tile "${input.startTileId}".`);
  }

  tiles[input.startTileId].discovered = true;
  tiles[input.startTileId].exploredCount = 1;
  getNeighborTileIds(input.startTileId, tiles).forEach((nId) => {
    if (tiles[nId]) {
      tiles[nId].discovered = true;
    }
  });

  const allegiance = ALLEGIANCES.find((a) => a.id === input.allegianceId);
  const playerFactionStanding: Record<string, number> = {
    faction_faithful: 0,
    faction_noldor: 0,
    faction_khazad: 0,
    faction_northmen: 10,
    faction_umbar: -20,
    faction_mordor: -30,
  };

  if (player.raceId === 'orc') {
    playerFactionStanding.faction_faithful = -50;
    playerFactionStanding.faction_noldor = -60;
    playerFactionStanding.faction_khazad = -50;
    playerFactionStanding.faction_northmen = -45;
    playerFactionStanding.faction_mordor = 25;
  }

  if (allegiance?.factionId) {
    playerFactionStanding[allegiance.factionId] =
      (playerFactionStanding[allegiance.factionId] ?? 0) + allegiance.startingReputationOffset;
  }

  const startTile = tiles[input.startTileId];
  const origin = ORIGINS.find((o) => o.id === input.originId);
  const race = RACES[player.raceId];
  const initialClock = createInitialClock();

  const openingJournal: JournalEntry[] = [
    {
      id: 'jrnl_opening',
      dateLabel: formatSecondAgeDate(initialClock.date),
      title: `Chronicle of ${player.name}`,
      body: `In the wake of Númenor’s drowning beneath the Western Sea, ${player.name} (${race.name}, ${origin?.name ?? 'Wanderer'}) sets foot in ${startTile.name}. ${startTile.ambientDescription}`,
      category: 'chronicle',
    },
  ];

  return {
    schemaVersion: CURRENT_WORLD_SCHEMA_VERSION,
    campaignId: `camp_${Date.now()}`,
    createdAtIso: new Date().toISOString(),
    clock: initialClock,
    player,
    playerTileId: startTile.id,
    inSettlement:
      Boolean(startTile.settlementId && player.raceId !== 'orc') ||
      Boolean(
        startTile.settlementId &&
          startTile.controllingFactionId === 'faction_mordor' &&
          player.raceId === 'orc'
      ),
    inventory: startingInventory,
    tiles,
    settlements: structuredClone(INITIAL_SETTLEMENTS),
    landmarks: structuredClone(INITIAL_LANDMARKS),
    factions: structuredClone(INITIAL_FACTIONS),
    armies: structuredClone(INITIAL_ARMIES),
    npcs: structuredClone(INITIAL_NPCS),
    historicalMilestones: SECOND_AGE_MILESTONES.map((m) => ({ ...m })),
    worldEvents: [
      {
        id: 'evt_akallabeth',
        dateLabel: 'S.A. 3319, Narvinyë 1',
        headline: 'The Downfall of Númenor',
        detail:
          'The great island of Westernesse has sunk beneath the waves. Elendil and his sons reach Middle-earth with the surviving Faithful.',
        regionName: 'Western Shores',
      },
    ],
    journal: openingJournal,
    activeEncounter: null,
    playerFactionStanding,
  };
}

export function advanceTimeAndWorld(state: WorldState, hours: number): WorldState {
  const { nextClock, daysPassed, yearsPassed, appliedHours, valid } = advanceClockHours(
    state.clock,
    hours
  );

  if (!valid || appliedHours <= 0) {
    return state;
  }

  const { updatedPlayer, agingNote } = applyYearsPassedToCharacter(state.player, yearsPassed);

  let nextVitals = { ...updatedPlayer.vitals };
  if (daysPassed > 0) {
    const rationLoss = Math.min(nextVitals.rations, daysPassed);
    nextVitals.rations -= rationLoss;
    if (nextVitals.rations === 0 && rationLoss < daysPassed) {
      nextVitals.morale = Math.max(5, nextVitals.morale - 4);
      nextVitals.stamina = Math.max(2, nextVitals.stamina - 4);
    }
  }

  let nextState: WorldState = {
    ...state,
    clock: nextClock,
    player: {
      ...updatedPlayer,
      vitals: nextVitals,
    },
  };

  if (agingNote) {
    nextState.journal = appendJournal(nextState, 'Passing of Years', agingNote, 'chronicle');
  }

  nextState = simulateWorldTimePassage(nextState, appliedHours, daysPassed);
  return nextState;
}

function rollWildernessEncounter(state: WorldState, tile: WorldTile): ActiveEncounter | null {
  const roll = Math.random();
  const armiesHere = Object.values(state.armies).filter(
    (a) => a.tileId === tile.id && a.totalStrength > 0
  );
  const standing = tile.controllingFactionId
    ? state.playerFactionStanding[tile.controllingFactionId] ?? 0
    : 0;

  if (armiesHere.length > 0 && roll < 0.55) {
    const army = armiesHere[0];
    const faction = state.factions[army.factionId];
    if (!faction) return null;
    const armyStanding = state.playerFactionStanding[army.factionId] ?? 0;

    if (armyStanding < -15) {
      return {
        id: `enc_patrol_${Date.now()}`,
        kind: 'hostile_band',
        title: `Outriders of ${army.name}`,
        description: `Mounted scouts flying the banner of ${faction.shortName} emerge from the ridge, weapons drawn, demanding your allegiance and business in ${tile.name}.`,
        turnCount: 1,
        opponentName: `${army.name} Vanguard`,
        opponentFactionId: army.factionId,
        opponentStrength: 14 + tile.dangerLevel,
        opponentMorale: 16,
        resolved: false,
        choices: [
          { id: 'parley', label: 'Parley and present safe-conduct', detail: 'Diplomacy check to avoid bloodshed.' },
          { id: 'stealth', label: 'Slip into cover and evade', detail: 'Stealth check to vanish off the road.' },
          { id: 'strike', label: 'Stand and fight the vanguard', detail: 'Tactical clash using weapon and armor.' },
          { id: 'bribe', label: 'Offer 15 silver toll', detail: 'Pay coin to pass unmolested.', silverCost: 15 },
        ],
      };
    }

    return {
      id: `enc_friendly_patrol_${Date.now()}`,
      kind: 'patrol',
      title: `Scouts of ${army.name}`,
      description: `Armed patrols under ${army.commanderName} (${faction.shortName}) hail you along the trail, exchanging news of troop movements.`,
      turnCount: 1,
      opponentName: army.commanderName,
      opponentFactionId: army.factionId,
      opponentStrength: 10,
      opponentMorale: 18,
      resolved: false,
      choices: [
        { id: 'parley', label: 'Share road intelligence', detail: 'Gain faction standing and local rumors.' },
        { id: 'leave', label: 'Salute and ride onward', detail: 'Conclude the meeting peacefully.' },
      ],
    };
  }

  if (roll < 0.34) {
    const stockPool =
      tile.regionId === 'lindon' || tile.regionId === 'eriador'
        ? ['dried_rations', 'healing_herbs', 'furs_and_pelts', 'weathered_cloak', 'yew_longbow']
        : ['dried_rations', 'healing_herbs', 'numenorean_blade', 'khazad_buckler'];
    return {
      id: `enc_merchant_${Date.now()}`,
      kind: 'merchant',
      title: 'Dwarven & Frontier Pack-Train',
      description: `A wary merchant leading two heavily laden pack-ponies pauses beside a milestone in ${tile.name}, offering provisions and steel for silver coin.`,
      turnCount: 1,
      opponentName: 'Traveling Quartermaster',
      opponentFactionId: 'faction_northmen',
      opponentStrength: 8,
      opponentMorale: 15,
      merchantItemIds: stockPool,
      resolved: false,
      choices: [
        { id: 'parley', label: 'Ask for road rumors', detail: 'Persuasion check to learn distant news.' },
        { id: 'leave', label: 'Part ways peacefully', detail: 'Close barter and resume journey.' },
      ],
    };
  }

  if (roll < 0.34 + tile.dangerLevel * 0.055) {
    const isOrcTerritory = tile.regionId === 'mordor_marches' || standing >= 0;
    const enemyTitle =
      state.player.raceId === 'orc'
        ? 'Eriador Ranger Ambush'
        : isOrcTerritory
          ? 'Prowling Orc War-Band'
          : 'Lawless Hill-Raiders';
    return {
      id: `enc_hostile_${Date.now()}`,
      kind: 'hostile_band',
      title: enemyTitle,
      description: `Shadows detach themselves from rocks and scrub ahead. Armed raiders block the pass, eyeing your pack and steel.`,
      turnCount: 1,
      opponentName: enemyTitle,
      opponentFactionId: state.player.raceId === 'orc' ? 'faction_faithful' : 'faction_mordor',
      opponentStrength: 10 + tile.dangerLevel * 2,
      opponentMorale: 14,
      resolved: false,
      choices: [
        { id: 'strike', label: 'Draw arms and engage', detail: 'Contest steel and vigor in turn-based clash.' },
        { id: 'intimidate', label: 'Challenge their nerve', detail: 'Dread & Command check to scatter them.' },
        { id: 'stealth', label: 'Break line of sight and withdraw', detail: 'Stealth check to escape unscathed.' },
        { id: 'bribe', label: 'Toss 12 silver to distract them', detail: 'Buy space to retreat.', silverCost: 12 },
      ],
    };
  }

  if (roll < 0.8) {
    return {
      id: `enc_travelers_${Date.now()}`,
      kind: 'travelers',
      title: 'Exiled Wayfarers',
      description: `A small band of cloaked travelers rests beside a cold firepit, carrying word of coastal landings and rising walls in the south.`,
      turnCount: 1,
      opponentName: 'Wayfarer Spokesman',
      opponentFactionId: null,
      opponentStrength: 6,
      opponentMorale: 14,
      resolved: false,
      choices: [
        { id: 'parley', label: 'Share fire and hear their tale', detail: 'Restores +3 morale and reveals regional news.' },
        { id: 'leave', label: 'Nod in passing and continue', detail: 'Keep your own counsel.' },
      ],
    };
  }

  return null;
}

export function travelToTile(state: WorldState, targetTileId: string): WorldState {
  if (state.activeEncounter) return state;
  if (!state.tiles[state.playerTileId] || !state.tiles[targetTileId]) return state;

  const routes = getAvailableRoutes(state.tiles, state.playerTileId, state.clock.weather);
  const chosenRoute = routes.find((r) => r.targetTileId === targetTileId);
  if (!chosenRoute) return state;

  const weight = calculateCarryWeight(state.inventory);
  const cap = calculateCarryCapacity(state.player);
  const encumberedPenalty = weight > cap ? 1.35 : 1.0;
  const hours = Math.max(1, Math.round(chosenRoute.travelHours * encumberedPenalty));

  const nextTiles = { ...state.tiles };
  const targetTile = { ...nextTiles[targetTileId], discovered: true };
  nextTiles[targetTileId] = targetTile;

  getNeighborTileIds(targetTileId, nextTiles).forEach((nId) => {
    if (nextTiles[nId] && !nextTiles[nId].discovered) {
      nextTiles[nId] = { ...nextTiles[nId], discovered: true };
    }
  });

  const staminaCost = Math.max(
    2,
    Math.round(hours / 3) - (state.player.raceId === 'elf' ? 1 : 0)
  );
  let nextState: WorldState = {
    ...state,
    tiles: nextTiles,
    playerTileId: targetTileId,
    inSettlement: false,
    player: {
      ...state.player,
      vitals: {
        ...state.player.vitals,
        stamina: Math.max(1, state.player.vitals.stamina - staminaCost),
      },
    },
  };

  nextState = advanceTimeAndWorld(nextState, hours);

  const travelSummary = `Traveled ${chosenRoute.relativeDirection.toLowerCase()} for ${hours} hours to reach ${targetTile.name} (${targetTile.regionName}). ${targetTile.ambientDescription}`;
  nextState.journal = appendJournal(
    nextState,
    `Arrival at ${targetTile.name}`,
    travelSummary,
    'travel'
  );

  const encounter = rollWildernessEncounter(nextState, targetTile);
  if (encounter) {
    nextState = {
      ...nextState,
      activeEncounter: encounter,
      clock: enterTacticalTurns(nextState.clock, encounter.title),
    };
  }

  return nextState;
}

export function exploreSurroundings(state: WorldState): WorldState {
  if (state.activeEncounter) return state;
  const tile = state.tiles[state.playerTileId];
  if (!tile) return state;

  const nextTiles = {
    ...state.tiles,
    [tile.id]: {
      ...tile,
      exploredCount: tile.exploredCount + 1,
    },
  };

  let nextState: WorldState = {
    ...state,
    tiles: nextTiles,
    inSettlement: false,
  };

  nextState = advanceTimeAndWorld(nextState, 4);

  const landmark = tile.landmarkId ? nextState.landmarks[tile.landmarkId] : null;
  if (landmark && !landmark.discovered) {
    nextState.landmarks = {
      ...nextState.landmarks,
      [landmark.id]: { ...landmark, discovered: true },
    };
    nextState.player = {
      ...nextState.player,
      renown: nextState.player.renown + 2,
    };
    nextState.journal = appendJournal(
      nextState,
      `Landmark Discovered: ${landmark.name}`,
      `${landmark.description} You chart the approaches carefully (+2 Renown).`,
      'chronicle'
    );
    return nextState;
  }

  const check = performSkillCheck(nextState.player, 'survival', 11);
  if (check.success) {
    const foundRations = tile.resources.includes('fish') || tile.resources.includes('grain') ? 2 : 1;
    const foundCoin = Math.floor(Math.random() * 6) + 2;
    nextState.player = {
      ...nextState.player,
      vitals: {
        ...nextState.player.vitals,
        rations: nextState.player.vitals.rations + foundRations,
        silver: nextState.player.vitals.silver + foundCoin,
      },
    };
    nextState.journal = appendJournal(
      nextState,
      `Scouting ${tile.name}`,
      `Your survey of the ${tile.regionName} borderlands yields fresh game and abandoned trail-cache (+${foundRations} rations, +${foundCoin} silver).`,
      'travel'
    );
  } else {
    nextState.journal = appendJournal(
      nextState,
      `Scouting ${tile.name}`,
      `You range widely across ${tile.name}, noting old tracks and wind-bent cairns, though little of value lies unclaimed.`,
      'travel'
    );
  }

  const encounter = rollWildernessEncounter(nextState, tile);
  if (encounter) {
    nextState = {
      ...nextState,
      activeEncounter: encounter,
      clock: enterTacticalTurns(nextState.clock, encounter.title),
    };
  }

  return nextState;
}

export function investigateLandmark(state: WorldState): WorldState {
  if (state.activeEncounter) return state;
  const tile = state.tiles[state.playerTileId];
  const landmark = tile?.landmarkId ? state.landmarks[tile.landmarkId] : null;
  if (!tile || !landmark) return state;

  let nextState = advanceTimeAndWorld(state, 3);
  const alreadySearched = landmark.searched;

  const updatedLandmark = { ...landmark, discovered: true, searched: true };
  nextState.landmarks = {
    ...nextState.landmarks,
    [landmark.id]: updatedLandmark,
  };

  if (!alreadySearched) {
    const check = performSkillCheck(nextState.player, 'lore', 10 + landmark.dangerRating);
    let rewardText = '';
    if (landmark.rewardItemId && ITEMS[landmark.rewardItemId]) {
      nextState.inventory = addItemToInventory(nextState.inventory, landmark.rewardItemId, 1);
      rewardText = ` Recovered ${ITEMS[landmark.rewardItemId].name}.`;
    }
    const silverGain = check.success ? 12 : 4;
    nextState.player = {
      ...nextState.player,
      renown: nextState.player.renown + (check.success ? 3 : 1),
      vitals: {
        ...nextState.player.vitals,
        silver: nextState.player.vitals.silver + silverGain,
      },
    };
    nextState.journal = appendJournal(
      nextState,
      `Explored ${landmark.name}`,
      `${landmark.hiddenLore}${rewardText} (+${silverGain} silver, +${check.success ? 3 : 1} Renown)`,
      'chronicle'
    );
  } else {
    nextState.journal = appendJournal(
      nextState,
      `Revisited ${landmark.name}`,
      `${landmark.description} Nothing further remains hidden among these stones.`,
      'travel'
    );
  }

  return nextState;
}

export function campAndRest(state: WorldState, hours = 8): WorldState {
  if (state.activeEncounter) return state;
  if (!Number.isFinite(hours) || hours <= 0) return state;
  const tile = state.tiles[state.playerTileId];
  if (!tile) return state;

  const inSafeHaven = Boolean(state.inSettlement && tile.settlementId && state.settlements[tile.settlementId]);

  let nextState = advanceTimeAndWorld(state, hours);
  const healthGain = inSafeHaven ? 10 : 6;
  const staminaGain = inSafeHaven ? 14 : 10;
  const moraleGain = inSafeHaven ? 6 : 3;

  const bonus = getEquipmentCombatBonuses(nextState.player).moraleBonus;

  nextState = {
    ...nextState,
    player: {
      ...nextState.player,
      vitals: {
        ...nextState.player.vitals,
        health: Math.min(nextState.player.vitals.maxHealth, nextState.player.vitals.health + healthGain),
        stamina: Math.min(nextState.player.vitals.maxStamina, nextState.player.vitals.stamina + staminaGain),
        morale: Math.min(
          nextState.player.vitals.maxMorale,
          nextState.player.vitals.morale + moraleGain + Math.floor(bonus / 2)
        ),
      },
    },
  };

  const phase = getTimePhase(nextState.clock.date.hour);
  nextState.journal = appendJournal(
    nextState,
    inSafeHaven ? 'Rested in Quarters' : 'Made Camp in the Wild',
    inSafeHaven
      ? `You rest safely until ${phase.toLowerCase()} in ${state.settlements[tile.settlementId!].name}, tending gear and recovering vigor.`
      : `You pitch a sheltered camp outside ${tile.name} and keep quiet watch until ${phase.toLowerCase()}, restoring health and stamina.`,
    'camp'
  );

  return nextState;
}

export function toggleSettlementEntry(state: WorldState, enter: boolean): WorldState {
  const tile = state.tiles[state.playerTileId];
  if (!tile?.settlementId || !state.settlements[tile.settlementId]) return state;
  const settlement = state.settlements[tile.settlementId];
  const standing = settlement.controllingFactionId
    ? state.playerFactionStanding[settlement.controllingFactionId] ?? 0
    : 0;

  if (enter && standing <= -40) {
    return {
      ...state,
      journal: appendJournal(
        state,
        `Barred at ${settlement.name}`,
        `Gate-wardens cross spears before you. Your hostile standing with ${state.factions[settlement.controllingFactionId!]?.shortName ?? 'the garrison'} bars lawful entry.`,
        'encounter'
      ),
    };
  }

  return {
    ...state,
    inSettlement: enter,
    journal: appendJournal(
      state,
      enter ? `Entered ${settlement.name}` : `Departed ${settlement.name}`,
      enter
        ? `${settlement.description} ${settlement.rumors[0] ?? ''}`
        : `You step beyond the gates of ${settlement.name} onto the open approaches of ${tile.name}.`,
      'travel'
    ),
  };
}

export function speakWithNpc(state: WorldState, npcId: string): WorldState {
  const npc = state.npcs[npcId];
  if (!npc || !npc.alive || npc.locationTileId !== state.playerTileId) return state;

  const nextState = advanceTimeAndWorld(state, 1);
  nextState.npcs = {
    ...nextState.npcs,
    [npcId]: {
      ...npc,
      disposition: Math.min(100, npc.disposition + 3),
    },
  };

  nextState.journal = appendJournal(
    nextState,
    `Audience with ${npc.name}`,
    `${npc.greeting}\n\n${npc.councilResponse}`,
    'chronicle'
  );

  return nextState;
}

export function buyItemFromMarket(
  state: WorldState,
  itemId: string,
  priceMultiplier = 1.0
): WorldState {
  const item = ITEMS[itemId];
  if (!item || !Number.isFinite(priceMultiplier) || priceMultiplier <= 0) return state;
  const cost = Math.max(1, Math.round(item.baseValue * priceMultiplier));
  if (state.player.vitals.silver < cost) return state;

  const nextState: WorldState = {
    ...state,
    player: {
      ...state.player,
      vitals: {
        ...state.player.vitals,
        silver: state.player.vitals.silver - cost,
      },
    },
    inventory: addItemToInventory(state.inventory, itemId, 1),
  };

  nextState.journal = appendJournal(
    nextState,
    `Purchased ${item.name}`,
    `Paid ${cost} silver for ${item.name}.`,
    'trade'
  );

  return nextState;
}

export function sellItemToMarket(state: WorldState, itemId: string): WorldState {
  const item = ITEMS[itemId];
  const owned = state.inventory.find((i) => i.itemId === itemId);
  if (!item || !owned || owned.quantity <= 0) return state;

  const payout = Math.max(1, Math.round(item.baseValue * 0.55));
  const nextInventory = state.inventory
    .map((i) => (i.itemId === itemId ? { ...i, quantity: i.quantity - 1 } : i))
    .filter((i) => i.quantity > 0);

  const stillHas = nextInventory.some((i) => i.itemId === itemId);
  const nextEquipped = { ...state.player.equipped };
  if (!stillHas && item.equipSlot && nextEquipped[item.equipSlot] === itemId) {
    nextEquipped[item.equipSlot] = null;
  }

  const nextState: WorldState = {
    ...state,
    player: {
      ...state.player,
      equipped: nextEquipped,
      vitals: {
        ...state.player.vitals,
        silver: state.player.vitals.silver + payout,
      },
    },
    inventory: nextInventory,
  };

  nextState.journal = appendJournal(
    nextState,
    `Sold ${item.name}`,
    `Received ${payout} silver for ${item.name}.`,
    'trade'
  );

  return nextState;
}

export function resolveEncounterChoice(state: WorldState, choiceId: string): WorldState {
  const enc = state.activeEncounter;
  if (!enc) return state;

  const nextState = { ...state, clock: advanceTacticalTurn(state.clock) };
  const turnNote = `Turn ${enc.turnCount}`;

  if (choiceId === 'leave') {
    nextState.activeEncounter = null;
    nextState.clock = exitTacticalTurns(nextState.clock);
    nextState.journal = appendJournal(
      nextState,
      `${enc.title} (${turnNote})`,
      'You part ways without incident and resume your march.',
      'encounter'
    );
    return nextState;
  }

  if (choiceId === 'bribe') {
    const cost = enc.choices.find((c) => c.id === 'bribe')?.silverCost ?? 15;
    if (nextState.player.vitals.silver < cost) {
      nextState.journal = appendJournal(
        nextState,
        `${enc.title} (${turnNote})`,
        'Your purse lacks sufficient silver to satisfy their demand.',
        'encounter'
      );
      return nextState;
    }
    nextState.player = {
      ...nextState.player,
      vitals: { ...nextState.player.vitals, silver: nextState.player.vitals.silver - cost },
    };
    nextState.activeEncounter = null;
    nextState.clock = exitTacticalTurns(nextState.clock);
    nextState.journal = appendJournal(
      nextState,
      `${enc.title} (${turnNote})`,
      `You toss ${cost} silver into the dust and withdraw cleanly while they scramble for the coin.`,
      'encounter'
    );
    return nextState;
  }

  if (choiceId === 'parley') {
    if (enc.kind === 'travelers') {
      nextState.player = {
        ...nextState.player,
        vitals: {
          ...nextState.player.vitals,
          morale: Math.min(nextState.player.vitals.maxMorale, nextState.player.vitals.morale + 3),
        },
      };
      nextState.activeEncounter = null;
      nextState.clock = exitTacticalTurns(nextState.clock);
      nextState.journal = appendJournal(
        nextState,
        `${enc.title} (${turnNote})`,
        'Around a shared hearth-stone, the wayfarers recount sightings of banners mobilizing along the borders (+3 Morale).',
        'encounter'
      );
      return nextState;
    }

    const check = performSkillCheck(nextState.player, 'persuasion', 12);
    if (check.success) {
      if (enc.opponentFactionId) {
        nextState.playerFactionStanding = {
          ...nextState.playerFactionStanding,
          [enc.opponentFactionId]: (nextState.playerFactionStanding[enc.opponentFactionId] ?? 0) + 4,
        };
      }
      nextState.player = { ...nextState.player, renown: nextState.player.renown + 1 };
      nextState.activeEncounter = null;
      nextState.clock = exitTacticalTurns(nextState.clock);
      nextState.journal = appendJournal(
        nextState,
        `${enc.title} (${turnNote})`,
        `Your measured words (check ${check.total}) satisfy ${enc.opponentName}. They grant safe passage and share recent frontier tidings (+1 Renown).`,
        'encounter'
      );
    } else {
      nextState.activeEncounter = {
        ...enc,
        turnCount: enc.turnCount + 1,
        description: `${enc.opponentName} narrows their eyes at your reply (check ${check.total}). Tension sharpens; they demand steel, coin, or swift flight.`,
        choices: enc.choices.filter((c) => c.id !== 'parley'),
      };
    }
    return nextState;
  }

  if (choiceId === 'stealth') {
    const check = performSkillCheck(nextState.player, 'stealth', 12);
    if (check.success) {
      nextState.activeEncounter = null;
      nextState.clock = exitTacticalTurns(nextState.clock);
      nextState.journal = appendJournal(
        nextState,
        `${enc.title} (${turnNote})`,
        `Moving silently behind broken stone and brush (check ${check.total}), you slip away unseen.`,
        'encounter'
      );
    } else {
      const dmg = 4;
      nextState.player = {
        ...nextState.player,
        vitals: {
          ...nextState.player.vitals,
          health: Math.max(1, nextState.player.vitals.health - dmg),
        },
      };
      nextState.activeEncounter = {
        ...enc,
        turnCount: enc.turnCount + 1,
        description: `Loose scree betrays your footing (check ${check.total})! A parting arrow grazes your shoulder (-${dmg} Health).`,
      };
    }
    return nextState;
  }

  if (choiceId === 'intimidate') {
    const check = performSkillCheck(nextState.player, 'intimidation', 13);
    if (check.success) {
      nextState.player = { ...nextState.player, renown: nextState.player.renown + 2 };
      nextState.activeEncounter = null;
      nextState.clock = exitTacticalTurns(nextState.clock);
      nextState.journal = appendJournal(
        nextState,
        `${enc.title} (${turnNote})`,
        `Your fierce bearing breaks their resolve (check ${check.total}). ${enc.opponentName} retreats down the slope (+2 Renown).`,
        'encounter'
      );
    } else {
      nextState.activeEncounter = {
        ...enc,
        turnCount: enc.turnCount + 1,
        description: `${enc.opponentName} jeers at your threat (check ${check.total}) and closes the distance!`,
        choices: enc.choices.filter((c) => c.id !== 'intimidate'),
      };
    }
    return nextState;
  }

  if (choiceId === 'strike') {
    const gear = getEquipmentCombatBonuses(nextState.player);
    const skillToUse =
      nextState.player.skills.archery > nextState.player.skills.blades ? 'archery' : 'blades';
    const check = performSkillCheck(nextState.player, skillToUse, 11);
    const playerDamage = Math.max(3, check.total - 6 + gear.attackBonus);
    const nextOppStrength = enc.opponentStrength - playerDamage;

    if (nextOppStrength <= 0) {
      const lootSilver = Math.floor(Math.random() * 14) + 6;
      nextState.player = {
        ...nextState.player,
        renown: nextState.player.renown + 3,
        vitals: {
          ...nextState.player.vitals,
          silver: nextState.player.vitals.silver + lootSilver,
        },
      };
      nextState.activeEncounter = null;
      nextState.clock = exitTacticalTurns(nextState.clock);
      nextState.journal = appendJournal(
        nextState,
        `Victory over ${enc.opponentName} (${turnNote})`,
        `With decisive blows (check ${check.total}, ${playerDamage} damage), you break ${enc.opponentName}. You recover ${lootSilver} silver from the field (+3 Renown).`,
        'encounter'
      );
    } else {
      const incoming = Math.max(1, 6 - Math.floor(gear.defenseBonus / 2));
      nextState.player = {
        ...nextState.player,
        vitals: {
          ...nextState.player.vitals,
          health: Math.max(1, nextState.player.vitals.health - incoming),
          stamina: Math.max(1, nextState.player.vitals.stamina - 2),
        },
      };
      nextState.activeEncounter = {
        ...enc,
        turnCount: enc.turnCount + 1,
        opponentStrength: nextOppStrength,
        description: `Turn ${enc.turnCount}: You strike for ${playerDamage} damage (check ${check.total}), staggering ${enc.opponentName}, while taking ${incoming} damage in the exchange.`,
      };
    }
    return nextState;
  }

  return nextState;
}
