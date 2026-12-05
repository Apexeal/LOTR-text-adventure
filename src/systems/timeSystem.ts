import { SecondAgeDate, TimePhase, WorldClock } from '../types/time';

export const SECOND_AGE_MONTHS = [
  'Narvinyë',
  'Nénimë',
  'Súlimë',
  'Víressë',
  'Lótessë',
  'Nárië',
  'Cermië',
  'Urimë',
  'Yavannië',
  'Narquelië',
  'Hísimë',
  'Ringarë',
];

export function getTimePhase(hour: number): TimePhase {
  if (hour >= 5 && hour < 7) return 'Dawn';
  if (hour >= 7 && hour < 11) return 'Morning';
  if (hour >= 11 && hour < 14) return 'Midday';
  if (hour >= 14 && hour < 18) return 'Afternoon';
  if (hour >= 18 && hour < 21) return 'Dusk';
  return 'Night';
}

export function formatSecondAgeDate(date: SecondAgeDate): string {
  const month = SECOND_AGE_MONTHS[date.monthIndex] ?? 'Narvinyë';
  const phase = getTimePhase(date.hour);
  return `S.A. ${date.year} · ${month} ${date.day} · ${phase}`;
}

export function formatShortDate(date: SecondAgeDate): string {
  const month = SECOND_AGE_MONTHS[date.monthIndex] ?? 'Narvinyë';
  return `S.A. ${date.year}, ${month} ${date.day}`;
}

export function advanceClockHours(clock: WorldClock, hours: number): {
  nextClock: WorldClock;
  daysPassed: number;
  yearsPassed: number;
} {
  let { year, monthIndex, day, hour } = clock.date;
  const startDayCount = year * 360 + monthIndex * 30 + day;
  const startYear = year;

  hour += Math.max(1, Math.round(hours));
  while (hour >= 24) {
    hour -= 24;
    day += 1;
    if (day > 30) {
      day = 1;
      monthIndex += 1;
      if (monthIndex >= 12) {
        monthIndex = 0;
        year += 1;
      }
    }
  }

  const endDayCount = year * 360 + monthIndex * 30 + day;
  const daysPassed = Math.max(0, endDayCount - startDayCount);
  const yearsPassed = Math.max(0, year - startYear);

  const weatherRoll = (clock.totalHoursElapsed + hours) % 19;
  let weather = clock.weather;
  if (hours >= 4) {
    if (weatherRoll < 6) weather = 'Clear';
    else if (weatherRoll < 10) weather = 'Overcast';
    else if (weatherRoll < 13) weather = 'Coastal Mist';
    else if (weatherRoll < 16) weather = 'Rain';
    else weather = 'Gale';
  }

  return {
    nextClock: {
      ...clock,
      date: { year, monthIndex, day, hour },
      totalHoursElapsed: clock.totalHoursElapsed + hours,
      weather,
    },
    daysPassed,
    yearsPassed,
  };
}

export function enterTacticalTurns(clock: WorldClock, contextLabel: string): WorldClock {
  return {
    ...clock,
    mode: 'tactical_turn',
    turnState: {
      turnNumber: 1,
      actorOrder: ['player', 'opponent'],
      activeActorIndex: 0,
      contextLabel,
    },
  };
}

export function advanceTacticalTurn(clock: WorldClock): WorldClock {
  if (!clock.turnState) {
    return clock;
  }
  return {
    ...clock,
    turnState: {
      ...clock.turnState,
      turnNumber: clock.turnState.turnNumber + 1,
    },
  };
}

export function exitTacticalTurns(clock: WorldClock): WorldClock {
  return {
    ...clock,
    mode: 'strategic',
    turnState: null,
  };
}
