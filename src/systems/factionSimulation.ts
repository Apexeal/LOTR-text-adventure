import { ArmyUnit, Faction } from '../types/factions';
import { Settlement, WorldTile } from '../types/geography';
import { WorldEventLog, WorldState } from '../types/worldState';
import { findNextStepTowardTile } from './geographySystem';
import { formatShortDate } from './timeSystem';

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

  // If raiding/expanding and at war, target a border enemy tile
  if ((faction.strategicFocus === 'raid' || faction.strategicFocus === 'expand') && warFactions.length > 0) {
    const enemyTiles = allTiles.filter(
      (t) => t.controllingFactionId && warFactions.includes(t.controllingFactionId) && t.id !== army.tileId
    );
    if (enemyTiles.length > 0) {
      const chosen = enemyTiles[Math.floor(Math.random() * enemyTiles.length)];
      return { targetTileId: chosen.id, mission: 'raid' };
    }
  }

  // Otherwise patrol friendly or allied tiles
  const friendlyTiles = allTiles.filter(
    (t) =>
      (t.controllingFactionId === faction.id ||
        (t.controllingFactionId && faction.stances[t.controllingFactionId] === 'allied')) &&
      t.id !== army.tileId
  );

  if (friendlyTiles.length > 0) {
    const chosen = friendlyTiles[Math.floor(Math.random() * friendlyTiles.length)];
    return { targetTileId: chosen.id, mission: 'patrol' };
  }

  // Fallback to capital settlement
  if (faction.capitalSettlementId && settlements[faction.capitalSettlementId]) {
    return {
      targetTileId: settlements[faction.capitalSettlementId].tileId,
      mission: 'garrison',
    };
  }

  return { targetTileId: null, mission: 'garrison' };
}

export function simulateWorldTimePassage(
  state: WorldState,
  hoursElapsed: number,
  daysPassed: number
): WorldState {
  if (hoursElapsed <= 0) return state;

  const nextFactions: Record<string, Faction> = structuredClone(state.factions);
  const nextArmies: Record<string, ArmyUnit> = structuredClone(state.armies);
  const nextSettlements: Record<string, Settlement> = structuredClone(state.settlements);
  const nextTiles: Record<string, WorldTile> = structuredClone(state.tiles);
  const nextMilestones = state.historicalMilestones.map((m) => ({ ...m }));
  const newEvents: WorldEventLog[] = [];
  const dateLabel = formatShortDate(state.clock.date);
  const currentTotalHours = state.clock.totalHoursElapsed;

  // 1. Check historical Second Age milestones
  for (const milestone of nextMilestones) {
    if (!milestone.triggered && state.clock.date.year >= milestone.triggerYear) {
      milestone.triggered = true;
      newEvents.push({
        id: `evt_ms_${milestone.id}_${currentTotalHours}`,
        dateLabel,
        headline: milestone.title,
        detail: milestone.summary,
        regionName: 'All Middle-earth',
      });
    }
  }

  // 2. Move armies every 12 hours of elapsed time
  for (const armyId of Object.keys(nextArmies)) {
    const army = nextArmies[armyId];
    const faction = nextFactions[army.factionId];
    if (!faction || army.totalStrength <= 0) continue;

    if (currentTotalHours - army.lastMovedHour >= 12) {
      army.lastMovedHour = currentTotalHours;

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

          // Resupply on friendly settlement
          const tile = nextTiles[nextStep];
          if (tile.settlementId && nextSettlements[tile.settlementId]) {
            const st = nextSettlements[tile.settlementId];
            if (st.controllingFactionId === army.factionId) {
              army.suppliesDays = 25;
            }
          }
        }
      }
    }
  }

  // 3. Resolve army clashes when hostile forces occupy the same tile
  const tileArmiesMap: Record<string, ArmyUnit[]> = {};
  Object.values(nextArmies).forEach((army) => {
    if (army.totalStrength > 0) {
      if (!tileArmiesMap[army.tileId]) tileArmiesMap[army.tileId] = [];
      tileArmiesMap[army.tileId].push(army);
    }
  });

  for (const [tileId, armiesHere] of Object.entries(tileArmiesMap)) {
    if (armiesHere.length < 2) continue;
    for (let i = 0; i < armiesHere.length; i++) {
      for (let j = i + 1; j < armiesHere.length; j++) {
        const a = armiesHere[i];
        const b = armiesHere[j];
        if (a.totalStrength <= 0 || b.totalStrength <= 0) continue;
        const factionA = nextFactions[a.factionId];
        const factionB = nextFactions[b.factionId];
        if (!factionA || !factionB) continue;

        if (factionA.stances[b.factionId] === 'war' || factionB.stances[a.factionId] === 'war') {
          // Strategic skirmish calculation
          const powerA = a.totalStrength * (0.7 + a.morale / 200);
          const powerB = b.totalStrength * (0.7 + b.morale / 200);
          const lossA = Math.min(a.totalStrength - 40, Math.round(b.totalStrength * 0.14));
          const lossB = Math.min(b.totalStrength - 40, Math.round(a.totalStrength * 0.14));

          a.totalStrength = Math.max(60, a.totalStrength - Math.max(20, lossA));
          b.totalStrength = Math.max(60, b.totalStrength - Math.max(20, lossB));

          const tile = nextTiles[tileId];
          const winner = powerA >= powerB ? a : b;
          const loser = powerA >= powerB ? b : a;

          winner.morale = Math.min(100, winner.morale + 4);
          loser.morale = Math.max(25, loser.morale - 12);

          // Loser retreats to a neighboring friendly tile if possible
          const retreatTarget = pickNewArmyTarget(
            loser,
            nextFactions[loser.factionId],
            nextTiles,
            nextSettlements
          );
          if (retreatTarget.targetTileId) {
            const step = findNextStepTowardTile(nextTiles, tileId, retreatTarget.targetTileId);
            if (step) loser.tileId = step;
          }

          factionA.warExhaustion = Math.min(100, factionA.warExhaustion + 3);
          factionB.warExhaustion = Math.min(100, factionB.warExhaustion + 3);

          const headline = `Clash near ${tile.name}`;
          const detail = `${winner.name} (${nextFactions[winner.factionId].shortName}) repulsed ${loser.name} (${nextFactions[loser.factionId].shortName}) in ${tile.regionName}.`;

          newEvents.push({
            id: `evt_clash_${tileId}_${currentTotalHours}_${i}_${j}`,
            dateLabel,
            headline,
            detail,
            regionName: tile.regionName,
          });

          // Propagate rumor into nearest settlement
          if (tile.settlementId && nextSettlements[tile.settlementId]) {
            const st = nextSettlements[tile.settlementId];
            st.unrest = Math.min(100, st.unrest + 5);
            st.rumors = [detail, ...st.rumors].slice(0, 4);
          }
        }
      }
    }
  }

  // 4. Daily faction & settlement evolution
  if (daysPassed > 0) {
    for (const faction of Object.values(nextFactions)) {
      faction.treasury = Math.max(0, faction.treasury + daysPassed * 18);
      faction.manpower = Math.min(12000, faction.manpower + daysPassed * 12);

      // Ruler strategic shifts when war exhaustion rises or treasury swells
      if (faction.warExhaustion > 55 && faction.strategicFocus === 'expand') {
        faction.strategicFocus = 'fortify';
        newEvents.push({
          id: `evt_policy_${faction.id}_${currentTotalHours}`,
          dateLabel,
          headline: `${faction.shortName} shifts to defense`,
          detail: `${faction.leaderName} orders garrisons reinforced to recover from mounting war exhaustion.`,
          regionName: 'Realm Council',
        });
      } else if (faction.id === 'faction_khazad' && state.clock.date.year >= 3322) {
        if (faction.stances.faction_mordor === 'tense') {
          faction.stances.faction_mordor = 'war';
          nextFactions.faction_mordor.stances.faction_khazad = 'war';
          newEvents.push({
            id: `evt_khazad_war_${currentTotalHours}`,
            dateLabel,
            headline: 'Khazad-dûm seals passes against Mordor',
            detail: 'King Durin IV declares open hostility toward Mordor raiders threatening the Anduin trade roads.',
            regionName: 'Misty Mountains',
          });
        }
      }
    }

    for (const settlement of Object.values(nextSettlements)) {
      const faction = settlement.controllingFactionId
        ? nextFactions[settlement.controllingFactionId]
        : null;
      const raidPresent = Object.values(nextArmies).some(
        (a) =>
          a.tileId === settlement.tileId &&
          settlement.controllingFactionId &&
          nextFactions[a.factionId]?.stances[settlement.controllingFactionId] === 'war'
      );

      if (raidPresent) {
        settlement.prosperity = Math.max(10, settlement.prosperity - daysPassed * 3);
        settlement.unrest = Math.min(95, settlement.unrest + daysPassed * 4);
        settlement.garrisonStrength = Math.max(80, settlement.garrisonStrength - daysPassed * 25);

        if (settlement.garrisonStrength <= 120) {
          const invader = Object.values(nextArmies).find(
            (a) =>
              a.tileId === settlement.tileId &&
              settlement.controllingFactionId &&
              nextFactions[a.factionId]?.stances[settlement.controllingFactionId] === 'war'
          );
          if (invader) {
            const oldOwnerName = faction?.shortName ?? 'local defenders';
            settlement.controllingFactionId = invader.factionId;
            nextTiles[settlement.tileId].controllingFactionId = invader.factionId;
            settlement.garrisonStrength = 350;
            settlement.unrest = 48;
            newEvents.push({
              id: `evt_capture_${settlement.id}_${currentTotalHours}`,
              dateLabel,
              headline: `${settlement.name} changes hands`,
              detail: `${invader.name} seized ${settlement.name} from ${oldOwnerName}.`,
              regionName: nextTiles[settlement.tileId].regionName,
            });
          }
        }
      } else {
        settlement.prosperity = Math.min(98, settlement.prosperity + daysPassed);
        settlement.unrest = Math.max(2, settlement.unrest - daysPassed);
        settlement.garrisonStrength = Math.min(3500, settlement.garrisonStrength + daysPassed * 8);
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
