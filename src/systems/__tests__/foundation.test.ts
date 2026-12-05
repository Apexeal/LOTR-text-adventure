import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { ITEMS } from '../../data/items';
import { ALLEGIANCES, ORIGINS, RACES } from '../../data/races';
import { INITIAL_TILES } from '../../data/worldSeed';
import { RaceId } from '../../types/character';
import { WorldTile } from '../../types/geography';
import {
  buildNewCharacter,
  CharacterCreationInput,
  createValidatedCharacter,
  validateCharacterCreationInput,
} from '../characterSystem';
import {
  advanceTimeAndWorld,
  campAndRest,
  createInitialWorldState,
  travelToTile,
} from '../explorationSystem';
import { simulateWorldTimePassage } from '../factionSimulation';
import {
  findNextStepTowardTile,
  getAvailableRoutes,
  validateWorldGeography,
} from '../geographySystem';
import {
  CURRENT_SAVE_SCHEMA_VERSION,
  exportWorldAsJson,
  importWorldFromJsonDetailed,
  listSaveSlots,
  loadWorldFromSlotDetailed,
  migrateWorldState,
  saveWorldToSlot,
} from '../saveLoadSystem';
import {
  advanceClockHours,
  createInitialClock,
  dateToAbsoluteHours,
  SECOND_AGE_START_DATE,
} from '../timeSystem';

// Minimal localStorage polyfill for Node test execution
function installMockLocalStorage() {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
    key: (idx: number) => Array.from(store.keys())[idx] ?? null,
    get length() {
      return store.size;
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
  return store;
}

function makeValidInputForRace(raceId: RaceId): CharacterCreationInput {
  const race = RACES[raceId];
  const origin = ORIGINS.find((o) => o.allowedRaces.includes(raceId))!;
  const allegiance =
    ALLEGIANCES.find(
      (a) =>
        a.allowedRaces.includes(raceId) &&
        origin.preferredAllegianceIds.includes(a.id)
    ) ?? ALLEGIANCES.find((a) => a.allowedRaces.includes(raceId))!;

  return {
    name: `Test ${race.name}`,
    raceId,
    originId: origin.id,
    allegianceId: allegiance.id,
    startTileId: origin.allowedStartTileIds[0],
    ageYears: race.lifespan.startingAgeMin,
    attributePointsSpent: {},
  };
}

describe('1. Character Creation Validation', () => {
  it('supports creating valid characters for all 5 playable races with valid starting gear', () => {
    const raceIds: RaceId[] = ['man', 'elf', 'dwarf', 'orc', 'istari'];
    for (const raceId of raceIds) {
      const input = makeValidInputForRace(raceId);
      const res = createValidatedCharacter(input);
      assert.equal(res.ok, true, `Expected ${raceId} creation to succeed`);
      if (res.ok) {
        assert.equal(res.player.raceId, raceId);
        assert.ok(res.startingInventory.length > 0);
        for (const item of res.startingInventory) {
          assert.ok(ITEMS[item.itemId], `Missing item definition for ${item.itemId}`);
        }
        // Main hand or cloak should be auto-equipped when present in starting kit
        assert.ok(res.player.equipped.mainHand !== null);
      }
    }
  });

  it('rejects attribute budget overflow, negative/fractional points, and race-restricted attributes', () => {
    const manBase = makeValidInputForRace('man');
    const overBudget = validateCharacterCreationInput({
      ...manBase,
      attributePointsSpent: { might: 4, agility: 3 },
    });
    assert.equal(overBudget.valid, false);
    assert.ok(overBudget.errors.some((e) => e.includes('exceeding the budget')));

    const negativePts = validateCharacterCreationInput({
      ...manBase,
      attributePointsSpent: { might: -2 },
    });
    assert.equal(negativePts.valid, false);

    const fractionalPts = validateCharacterCreationInput({
      ...manBase,
      attributePointsSpent: { might: 1.5 },
    });
    assert.equal(fractionalPts.valid, false);

    // Orcs cannot invest bonus points into spirit
    const orcBase = makeValidInputForRace('orc');
    const orcSpirit = validateCharacterCreationInput({
      ...orcBase,
      attributePointsSpent: { spirit: 2 },
    });
    assert.equal(orcSpirit.valid, false);
    assert.ok(orcSpirit.errors.some((e) => e.includes('cannot allocate bonus points')));
  });

  it('rejects invalid race, mismatched origin/allegiance, invalid location, and invalid age', () => {
    const manBase = makeValidInputForRace('man');

    const badRace = validateCharacterCreationInput({
      ...manBase,
      raceId: 'hobbit' as RaceId,
    });
    assert.equal(badRace.valid, false);

    const badOrigin = validateCharacterCreationInput({
      ...manBase,
      originId: 'noldor_warden', // elf origin for a man
    });
    assert.equal(badOrigin.valid, false);

    const badAllegiance = validateCharacterCreationInput({
      ...makeValidInputForRace('orc'),
      allegianceId: 'high_kingdom_noldor',
    });
    assert.equal(badAllegiance.valid, false);

    const badLocation = validateCharacterCreationInput({
      ...manBase,
      startTileId: 'nonexistent_tile',
    });
    assert.equal(badLocation.valid, false);

    const badAge = validateCharacterCreationInput({
      ...manBase,
      ageYears: 500,
    });
    assert.equal(badAge.valid, false);

    assert.throws(() => buildNewCharacter({ ...manBase, name: ' ' }));
  });
});

describe('2. World Time & Calendar Reliability', () => {
  it('keeps displayed calendar date and totalHoursElapsed synchronized across fractional and large advances', () => {
    let clock = createInitialClock();
    const startAbs = dateToAbsoluteHours(SECOND_AGE_START_DATE);

    const steps = [2.6, 0.2, 8, 24, 150, 8640];
    for (const step of steps) {
      const res = advanceClockHours(clock, step);
      assert.equal(res.valid, true);
      clock = res.nextClock;
      const computedElapsed = dateToAbsoluteHours(clock.date) - startAbs;
      assert.equal(
        computedElapsed,
        clock.totalHoursElapsed,
        `Calendar hours (${computedElapsed}) must equal totalHoursElapsed (${clock.totalHoursElapsed})`
      );
    }
  });

  it('handles zero, negative, NaN, and Infinity safely without desynchronizing', () => {
    const clock = createInitialClock();

    const zeroRes = advanceClockHours(clock, 0);
    assert.equal(zeroRes.valid, true);
    assert.equal(zeroRes.appliedHours, 0);
    assert.equal(zeroRes.nextClock.totalHoursElapsed, 0);
    assert.deepEqual(zeroRes.nextClock.date, clock.date);

    for (const bad of [-5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const badRes = advanceClockHours(clock, bad);
      assert.equal(badRes.valid, false);
      assert.equal(badRes.appliedHours, 0);
      assert.equal(badRes.nextClock.totalHoursElapsed, 0);
      assert.deepEqual(badRes.nextClock.date, clock.date);
    }
  });

  it('triggers historical milestones only once even across repeated time updates', () => {
    let world = createInitialWorldState(makeValidInputForRace('man'));
    // Advance > 1 full year (360 * 24 = 8640 hours) to enter S.A. 3320
    world = advanceTimeAndWorld(world, 8700);
    const foundingEventsFirst = world.worldEvents.filter(
      (e) => e.id === 'evt_ms_milestone_founding_realms'
    );
    assert.equal(foundingEventsFirst.length, 1);

    // Advance another 10 days; milestone must not fire again
    world = advanceTimeAndWorld(world, 240);
    const foundingEventsSecond = world.worldEvents.filter(
      (e) => e.id === 'evt_ms_milestone_founding_realms'
    );
    assert.equal(foundingEventsSecond.length, 1);
  });
});

describe('3. Faction & Army Simulation', () => {
  it('enforces single clash per army per update, prevents self-combat, and syncs army composition', () => {
    const world = createInitialWorldState(makeValidInputForRace('man'));
    // Place 3 armies on dagorlad_plain:
    // - army_gondor_marchwardens (faithful, at war with mordor & umbar)
    // - army_mordor_raiders (mordor, at war with faithful)
    // - army_umbar_corsairs (umbar, at war with faithful, friendly with mordor)
    // Plus a second faithful army to confirm same-faction armies never clash
    const modified = structuredClone(world);
    modified.armies.army_gondor_marchwardens.tileId = 'dagorlad_plain';
    modified.armies.army_gondor_marchwardens.lastMovedHour = 100;
    modified.armies.army_arnor_vanguard.tileId = 'dagorlad_plain';
    modified.armies.army_arnor_vanguard.lastMovedHour = 100;
    modified.armies.army_mordor_raiders.tileId = 'dagorlad_plain';
    modified.armies.army_mordor_raiders.lastMovedHour = 100;
    modified.armies.army_umbar_corsairs.tileId = 'dagorlad_plain';
    modified.armies.army_umbar_corsairs.lastMovedHour = 100;
    modified.armies.army_lindon_wardens.tileId = 'grey_havens';
    modified.armies.army_lindon_wardens.lastMovedHour = 100;
    modified.clock.totalHoursElapsed = 24;

    const after = simulateWorldTimePassage(modified, 4, 0);

    // Verify composition sums equal totalStrength for every army
    for (const army of Object.values(after.armies)) {
      const sum =
        army.composition.infantry + army.composition.archers + army.composition.cavalry;
      assert.equal(sum, army.totalStrength, `Composition mismatch for ${army.id}`);
    }

    // Verify no duplicate event IDs
    const ids = after.worldEvents.map((e) => e.id);
    assert.equal(new Set(ids).size, ids.length);

    // At most 2 clashes could occur among 2 faithful armies vs 2 hostile armies,
    // and no single army participates in more than 1 clash
    const newClashEvents = after.worldEvents.filter((e) => e.id.startsWith('evt_clash_'));
    assert.ok(newClashEvents.length >= 1 && newClashEvents.length <= 2);
  });

  it('recovers armies with corrupted tile locations to valid faction territory', () => {
    const world = createInitialWorldState(makeValidInputForRace('man'));
    world.armies.army_lindon_wardens.tileId = 'missing_tile_id';
    world.clock.totalHoursElapsed = 24;

    const after = simulateWorldTimePassage(world, 24, 1);
    assert.ok(after.tiles[after.armies.army_lindon_wardens.tileId]);
  });
});

describe('4. Geography & Exploration Consistency', () => {
  it('validates all initial tiles, terrains, regions, and bidirectional passages', () => {
    const tilesMap: Record<string, WorldTile> = {};
    INITIAL_TILES.forEach((t) => {
      tilesMap[t.id] = t;
    });

    const validation = validateWorldGeography(tilesMap);
    assert.equal(validation.valid, true, validation.errors.join('; '));

    // Verify pathfinding reaches across Middle-earth without errors
    const step = findNextStepTowardTile(tilesMap, 'grey_havens', 'barad_dur_marches');
    assert.ok(step !== null && Boolean(tilesMap[step]));
  });

  it('prevents traveling to nonexistent or non-adjacent tiles and keeps coordinates hidden from routes', () => {
    const world = createInitialWorldState(makeValidInputForRace('man'));
    const routes = getAvailableRoutes(world.tiles, world.playerTileId, world.clock.weather);
    assert.ok(routes.length > 0);
    for (const route of routes) {
      assert.equal('coord' in route, false);
    }

    const badDest = travelToTile(world, 'nonexistent_place');
    assert.equal(badDest.playerTileId, world.playerTileId);
    assert.equal(badDest.clock.totalHoursElapsed, world.clock.totalHoursElapsed);

    const nonAdjacent = travelToTile(world, 'barad_dur_marches');
    assert.equal(nonAdjacent.playerTileId, world.playerTileId);

    const validDest = travelToTile(world, routes[0].targetTileId);
    assert.equal(validDest.playerTileId, routes[0].targetTileId);
    assert.ok(validDest.clock.totalHoursElapsed > world.clock.totalHoursElapsed);

    // Invalid rest duration is safely ignored
    const badRest = campAndRest(validDest, -4);
    assert.equal(badRest.clock.totalHoursElapsed, validDest.clock.totalHoursElapsed);
  });
});

describe('5. Save & Load, Versioning, Migration, and Corruption Safety', () => {
  let rawStore: Map<string, string>;

  beforeEach(() => {
    rawStore = installMockLocalStorage();
  });

  it('preserves exact world state across save, load, export, and import', () => {
    let world = createInitialWorldState(makeValidInputForRace('dwarf'));
    world = campAndRest(world, 12);

    saveWorldToSlot(world, 'slot_1', 'Dwarf Campaign');
    const slots = listSaveSlots();
    assert.equal(slots.length, 1);

    const loaded = loadWorldFromSlotDetailed('slot_1');
    assert.equal(loaded.ok, true);
    if (loaded.ok) {
      assert.equal(loaded.world.schemaVersion, CURRENT_SAVE_SCHEMA_VERSION);
      assert.equal(loaded.world.player.name, world.player.name);
      assert.equal(loaded.world.clock.totalHoursElapsed, world.clock.totalHoursElapsed);
      assert.deepEqual(loaded.world.clock.date, world.clock.date);
    }

    const exported = exportWorldAsJson(world);
    const imported = importWorldFromJsonDetailed(exported);
    assert.equal(imported.ok, true);
    if (imported.ok) {
      assert.equal(imported.world.campaignId, world.campaignId);
    }
  });

  it('migrates v1 saves cleanly to v2 without losing progress', () => {
    const world = createInitialWorldState(makeValidInputForRace('elf'));
    const v1Save = structuredClone(world) as unknown as Record<string, unknown>;
    v1Save.schemaVersion = 1;
    const v1Tiles = v1Save.tiles as Record<string, Record<string, unknown>>;
    for (const tile of Object.values(v1Tiles)) {
      delete tile.connectedTileIds;
    }

    const migrated = migrateWorldState(v1Save);
    assert.equal(migrated.ok, true);
    if (migrated.ok) {
      assert.equal(migrated.migratedFrom, 1);
      assert.equal(migrated.world.schemaVersion, CURRENT_SAVE_SCHEMA_VERSION);
      assert.ok(Array.isArray(migrated.world.tiles.grey_havens.connectedTileIds));
    }
  });

  it('rejects malformed or corrupted saves gracefully while preserving raw storage data', () => {
    const corruptedPayload = '{ "broken": true, ';
    rawStore.set('apexeal_sa_rpg_slot_corrupt', corruptedPayload);

    const loadRes = loadWorldFromSlotDetailed('corrupt');
    assert.equal(loadRes.ok, false);
    assert.equal(
      rawStore.get('apexeal_sa_rpg_slot_corrupt'),
      corruptedPayload,
      'Corrupted save payload must not be deleted or overwritten'
    );

    const badImport = importWorldFromJsonDetailed('{"schemaVersion": 1, "player": null}');
    assert.equal(badImport.ok, false);
  });
});
