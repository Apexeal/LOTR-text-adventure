import { ArmyComposition, ArmyUnit, Faction } from '../types/factions';
import { Settlement, WorldTile } from '../types/geography';
import { WorldEventLog, WorldState } from '../types/worldState';
import { findNextStepTowardTile } from './geographySystem';
import { formatShortDate } from './timeSystem';

function scaleCompositionToStrength(
  composition: ArmyComposition,
  targetStrength: number
): ArmyComposition {
  const safeTarget = Math.max(0, Math.round(targetStrength));
  const currentSum = composition.infantry + composition.archers + composition.cavalry;
  if (safeTarget === 0) {
    return { infantry: 0, archers: 0, cavalry: 0 };
  }
  if (currentSum <= 0) {
    const inf = Math.round(safeTarget * 0.6);
    const arch = Math.round(safeTarget * 0.25);
    return {
      infantry: inf,
      archers: arch,
      cavalry: Math.max(0, safeTarget - inf - arch),
    };
  }
  const ratio = safeTarget / currentSum;
  const infantry = Math.max(0, Math.round(composition.infantry * ratio));
  const archers = Math.max(0, Math.round(composition.archers * ratio));
  const cavalry = Math.max(0, safeTarget - infantry - archers);
  return { infantry, archers, cavalry };
}

function resolveFallbackTileId(
  faction: Faction,
  tiles: Record<string, WorldTile>,
  settlements: Record<string, Settlement>
): string | null {
  if (faction.capitalSettlementId && settlements[faction.capitalSettlementId]) {
    const capTileId = settlements[faction.capitalSettlementId].tileId;
    if (tiles[capTileId]) return capTileId;
  }
  const factionTile = Object.values(tiles).find((t) => t.controllingFactionId === faction.id);
  if (factionTile) return factionTile.id;
  const firstTile = Object.values(tiles)[0];
  return firstTile ? firstTile.id : null;
}

function pickNewArmyTarget(
  army: ArmyUnit,
  faction: Faction,
  tiles: Record<string, WorldTile>,
  settlements: Record<string, Settlement>
): { targetTileId: string | null; mission: ArmyUnit['mission'] } {
  const allTiles = Object.values(tiles);
  const warFactions = Object.entries(faction.stances)
    .filter(([, stance]) => stance === 'war')
    .map(([id]) => id);

  if (
    (faction.strategicFocus === 'raid' || faction.strategicFocus === 'expand') &&
    warFactions.length > 0
  ) {
    const enemyTiles = allTiles.filter(
      (t) =>
        t.controllingFactionId &&
        warFactions.includes(t.controllingFactionId) &&
        t.id !== army.tileId &&
        Boolean(findNextStepTowardTile(tiles, army.tileId, t.id))
    );
    if (enemyTiles.length > 0) {
      const chosen = enemyTiles[Math.floor(Math.random() * enemyTiles.length)];
      return { targetTileId: chosen.id, mission: 'raid' };
    }
  }

  const friendlyTiles = allTiles.filter(
    (t) =>
      (t.controllingFactionId === faction.id ||
        (t.controllingFactionId && faction.stances[t.controllingFactionId] === 'allied')) &&
      t.id !== army.tileId &&
      Boolean(findNextStepTowardTile(tiles, army.tileId, t.id))
  );

  if (friendlyTiles.length > 0) {
    const chosen = friendlyTiles[Math.floor(Math.random() * friendlyTiles.length)];
    return { targetTileId: chosen.id, mission: 'patrol' };
  }

  if (faction.capitalSettlementId && settlements[faction.capitalSettlementId]) {
    const capTileId = settlements[faction.capitalSettlementId].tileId;
    if (tiles[capTileId]) {
      return {
        targetTileId: capTileId,
        mission: 'garrison',
      };
    }
  }

  return { targetTileId: null, mission: 'garrison' };
}

export function simulateWorldTimePassage(
  state: WorldState,
  hoursElapsed: number,
  daysPassed: number
): WorldState {
  if (!Number.isFinite(hoursElapsed) || hoursElapsed <= 0) return state;

  const nextFactions: Record<string, Faction> = structuredClone(state.factions);
  const nextArmies: Record<string, ArmyUnit> = structuredClone(state.armies);
  const nextSettlements: Record<string, Settlement> = structuredClone(state.settlements);
  const nextTiles: Record<string, WorldTile> = structuredClone(state.tiles);
  const nextMilestones = state.historicalMilestones.map((m) => ({ ...m }));
  const newEvents: WorldEventLog[] = [];
  const existingEventIds = new Set(state.worldEvents.map((e) => e.id));
  const dateLabel = formatShortDate(state.clock.date);
  const currentTotalHours = state.clock.totalHoursElapsed;
  const safeDaysPassed = Number.isFinite(daysPassed) && daysPassed > 0 ? Math.floor(daysPassed) : 0;

  const pushUniqueEvent = (evt: WorldEventLog) => {
    if (existingEventIds.has(evt.id)) return;
    existingEventIds.add(evt.id);
    newEvents.push(evt);
  };

  // 1. Check historical Second Age milestones (strictly one-time per campaign)
  for (const milestone of nextMilestones) {
    if (!milestone.triggered && state.clock.date.year >= milestone.triggerYear) {
      milestone.triggered = true;
      pushUniqueEvent({
        id: `evt_ms_${milestone.id}`,
        dateLabel,
        headline: milestone.title,
        detail: milestone.summary,
        regionName: 'All Middle-earth',
      });
    }
  }

  // 2. Validate army positions/ownership and move armies in 12-hour steps
  for (const armyId of Object.keys(nextArmies)) {
    const army = nextArmies[armyId];
    const faction = nextFactions[army.factionId];
    if (!faction || army.totalStrength <= 0) continue;

    if (!nextTiles[army.tileId]) {
      const fallback = resolveFallbackTileId(faction, nextTiles, nextSettlements);
      if (!fallback) continue;
      army.tileId = fallback;
    }

    if (army.targetTileId && !nextTiles[army.targetTileId]) {
      army.targetTileId = null;
    }

    // Keep composition synced with totalStrength
    const compSum =
      army.composition.infantry + army.composition.archers + army.composition.cavalry;
    if (compSum !== army.totalStrength) {
      army.composition = scaleCompositionToStrength(army.composition, army.totalStrength);
    }

    const elapsedSinceMove = currentTotalHours - army.lastMovedHour;
    const stepsDue = Math.min(8, Math.max(0, Math.floor(elapsedSinceMove / 12)));
    if (stepsDue <= 0) continue;

    army.lastMovedHour += stepsDue * 12;

    for (let stepIdx = 0; stepIdx < stepsDue; stepIdx++) {
      if (!army.targetTileId || army.targetTileId === army.tileId) {
        const nextOrder = pickNewArmyTarget(army, faction, nextTiles, nextSettlements);
        army.targetTileId = nextOrder.targetTileId;
        army.mission = nextOrder.mission;
      }

      if (army.targetTileId && army.targetTileId !== army.tileId) {
        const nextStep = findNextStepTowardTile(nextTiles, army.tileId, army.targetTileId);
        if (nextStep && nextTiles[nextStep]) {
          army.tileId = nextStep;
          army.suppliesDays = Math.max(2, army.suppliesDays - 1);

          const tile = nextTiles[nextStep];
          if (tile.settlementId && nextSettlements[tile.settlementId]) {
            const st = nextSettlements[tile.settlementId];
            if (st.controllingFactionId === army.factionId) {
              army.suppliesDays = 25;
            }
          }
        } else {
          // Target unreachable; clear target so a reachable order is chosen next step
          army.targetTileId = null;
        }
      }
    }
  }

  // 3. Resolve army clashes: at most ONE clash per army per simulation update, never self-combat
  const tileArmiesMap: Record<string, ArmyUnit[]> = {};
  Object.values(nextArmies)
    .sort((a, b) => a.id.localeCompare(b.id))
    .forEach((army) => {
      if (army.totalStrength > 0 && nextTiles[army.tileId] && nextFactions[army.factionId]) {
        if (!tileArmiesMap[army.tileId]) tileArmiesMap[army.tileId] = [];
        tileArmiesMap[army.tileId].push(army);
      }
    });

  const clashedArmyIds = new Set<string>();

  for (const [tileId, armiesHere] of Object.entries(tileArmiesMap)) {
    if (armiesHere.length < 2) continue;
    const tile = nextTiles[tileId];
    if (!tile) continue;

    for (let i = 0; i < armiesHere.length; i++) {
      const a = armiesHere[i];
      if (clashedArmyIds.has(a.id) || a.totalStrength <= 0 || a.tileId !== tileId) continue;

      for (let j = i + 1; j < armiesHere.length; j++) {
        const b = armiesHere[j];
        if (clashedArmyIds.has(b.id) || b.totalStrength <= 0 || b.tileId !== tileId) continue;
        if (a.id === b.id || a.factionId === b.factionId) continue;

        const factionA = nextFactions[a.factionId];
        const factionB = nextFactions[b.factionId];
        if (!factionA || !factionB) continue;

        const atWar =
          factionA.stances[b.factionId] === 'war' || factionB.stances[a.factionId] === 'war';
        if (!atWar) continue;

        // Mark both armies so neither fights again in this simulation step
        clashedArmyIds.add(a.id);
        clashedArmyIds.add(b.id);

        const powerA = a.totalStrength * (0.7 + a.morale / 200);
        const powerB = b.totalStrength * (0.7 + b.morale / 200);
        const lossA = Math.min(Math.max(0, a.totalStrength - 40), Math.max(20, Math.round(b.totalStrength * 0.14)));
        const lossB = Math.min(Math.max(0, b.totalStrength - 40), Math.max(20, Math.round(a.totalStrength * 0.14)));

        a.totalStrength = Math.max(40, a.totalStrength - lossA);
        b.totalStrength = Math.max(40, b.totalStrength - lossB);
        a.composition = scaleCompositionToStrength(a.composition, a.totalStrength);
        b.composition = scaleCompositionToStrength(b.composition, b.totalStrength);

        const winner = powerA >= powerB ? a : b;
        const loser = powerA >= powerB ? b : a;

        winner.morale = Math.min(100, winner.morale + 4);
        loser.morale = Math.max(25, loser.morale - 12);

        const loserFaction = nextFactions[loser.factionId];
        const retreatTarget = pickNewArmyTarget(loser, loserFaction, nextTiles, nextSettlements);
        if (retreatTarget.targetTileId && retreatTarget.targetTileId !== tileId) {
          const step = findNextStepTowardTile(nextTiles, tileId, retreatTarget.targetTileId);
          if (step && nextTiles[step]) {
            loser.tileId = step;
          }
        }

        factionA.warExhaustion = Math.min(100, factionA.warExhaustion + 3);
        factionB.warExhaustion = Math.min(100, factionB.warExhaustion + 3);

        const headline = `Clash near ${tile.name}`;
        const detail = `${winner.name} (${nextFactions[winner.factionId].shortName}) repulsed ${loser.name} (${nextFactions[loser.factionId].shortName}) in ${tile.regionName}.`;

        pushUniqueEvent({
          id: `evt_clash_${tileId}_${currentTotalHours}_${a.id}_${b.id}`,
          dateLabel,
          headline,
          detail,
          regionName: tile.regionName,
        });

        if (tile.settlementId && nextSettlements[tile.settlementId]) {
          const st = nextSettlements[tile.settlementId];
          st.unrest = Math.min(100, st.unrest + 5);
          if (st.rumors[0] !== detail) {
            st.rumors = [detail, ...st.rumors].slice(0, 4);
          }
        }

        break; // Army `a` has fought once this tick
      }
    }
  }

  // 4. Daily faction & settlement evolution
  if (safeDaysPassed > 0) {
    for (const faction of Object.values(nextFactions)) {
      faction.treasury = Math.max(0, faction.treasury + safeDaysPassed * 18);
      faction.manpower = Math.min(12000, faction.manpower + safeDaysPassed * 12);

      if (faction.warExhaustion > 55 && faction.strategicFocus === 'expand') {
        faction.strategicFocus = 'fortify';
        pushUniqueEvent({
          id: `evt_policy_${faction.id}_fortify_${state.clock.date.year}`,
          dateLabel,
          headline: `${faction.shortName} shifts to defense`,
          detail: `${faction.leaderName} orders garrisons reinforced to recover from mounting war exhaustion.`,
          regionName: 'Realm Council',
        });
      } else if (faction.id === 'faction_khazad' && state.clock.date.year >= 3322) {
        if (faction.stances.faction_mordor === 'tense') {
          faction.stances.faction_mordor = 'war';
          if (nextFactions.faction_mordor) {
            nextFactions.faction_mordor.stances.faction_khazad = 'war';
          }
          pushUniqueEvent({
            id: 'evt_khazad_war_mordor',
            dateLabel,
            headline: 'Khazad-dûm seals passes against Mordor',
            detail:
              'King Durin IV declares open hostility toward Mordor raiders threatening the Anduin trade roads.',
            regionName: 'Misty Mountains',
          });
        }
      }
    }

    for (const settlement of Object.values(nextSettlements)) {
      if (!nextTiles[settlement.tileId]) continue;

      const faction = settlement.controllingFactionId
        ? nextFactions[settlement.controllingFactionId]
        : null;

      const invader = Object.values(nextArmies).find(
        (a) =>
          a.totalStrength > 0 &&
          a.tileId === settlement.tileId &&
          settlement.controllingFactionId &&
          a.factionId !== settlement.controllingFactionId &&
          (nextFactions[a.factionId]?.stances[settlement.controllingFactionId] === 'war' ||
            faction?.stances[a.factionId] === 'war')
      );

      if (invader) {
        settlement.prosperity = Math.max(10, settlement.prosperity - safeDaysPassed * 3);
        settlement.unrest = Math.min(95, settlement.unrest + safeDaysPassed * 4);
        settlement.garrisonStrength = Math.max(
          80,
          settlement.garrisonStrength - safeDaysPassed * 25
        );

        if (settlement.garrisonStrength <= 120) {
          const oldOwnerName = faction?.shortName ?? 'local defenders';
          settlement.controllingFactionId = invader.factionId;
          nextTiles[settlement.tileId].controllingFactionId = invader.factionId;
          settlement.garrisonStrength = 350;
          settlement.unrest = 48;
          pushUniqueEvent({
            id: `evt_capture_${settlement.id}_${currentTotalHours}_${invader.factionId}`,
            dateLabel,
            headline: `${settlement.name} changes hands`,
            detail: `${invader.name} seized ${settlement.name} from ${oldOwnerName}.`,
            regionName: nextTiles[settlement.tileId].regionName,
          });
        }
      } else {
        settlement.prosperity = Math.min(98, settlement.prosperity + safeDaysPassed);
        settlement.unrest = Math.max(2, settlement.unrest - safeDaysPassed);
        settlement.garrisonStrength = Math.min(
          3500,
          settlement.garrisonStrength + safeDaysPassed * 8
        );
      }
    }
  }

  const combinedEvents = [...newEvents, ...state.worldEvents].slice(0, 30);

  return {
    ...state,
    factions: nextFactions,
    armies: nextArmies,
    settlements: nextSettlements,
    tiles: nextTiles,
    historicalMilestones: nextMilestones,
    worldEvents: combinedEvents,
  };
}
