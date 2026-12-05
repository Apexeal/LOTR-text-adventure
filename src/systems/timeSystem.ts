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

export const SECOND_AGE_START_DATE: SecondAgeDate = {
  year: 3319,
  monthIndex: 0,
  day: 14,
  hour: 9,
};

export function createInitialClock(): WorldClock {
  return {
    date: { ...SECOND_AGE_START_DATE },
    totalHoursElapsed: 0,
    mode: 'strategic',
    turnState: null,
    weather: 'Coastal Mist',
  };
}

export function dateToAbsoluteHours(date: SecondAgeDate): number {
  const year = Math.max(0, Math.floor(date.year));
  const monthIndex = Math.min(11, Math.max(0, Math.floor(date.monthIndex)));
  const day = Math.min(30, Math.max(1, Math.floor(date.day)));
  const hour = Math.min(23, Math.max(0, Math.floor(date.hour)));
  return ((year * 12 + monthIndex) * 30 + (day - 1)) * 24 + hour;
}

export function absoluteHoursToDate(absHours: number): SecondAgeDate {
  const safeHours = Math.max(0, Math.floor(absHours));
  const totalDays = Math.floor(safeHours / 24);
  const hour = safeHours % 24;
  const totalMonths = Math.floor(totalDays / 30);
  const day = (totalDays % 30) + 1;
  const year = Math.floor(totalMonths / 12);
  const monthIndex = totalMonths % 12;
  return { year, monthIndex, day, hour };
}

export function validateTimeAdvanceHours(hours: number): {
  valid: boolean;
  appliedHours: number;
  error?: string;
} {
  if (typeof hours !== 'number' || !Number.isFinite(hours)) {
    return { valid: false, appliedHours: 0, error: 'Time increment must be a finite number.' };
  }
  if (hours < 0) {
    return { valid: false, appliedHours: 0, error: 'Time cannot advance backward.' };
  }
  return {
    valid: true,
    appliedHours: Math.round(hours),
  };
}

export function repairClockConsistency(clock: WorldClock): WorldClock {
  const validHour = Number.isFinite(clock.date.hour)
    ? Math.min(23, Math.max(0, Math.floor(clock.date.hour)))
    : SECOND_AGE_START_DATE.hour;
  const validDay = Number.isFinite(clock.date.day)
    ? Math.min(30, Math.max(1, Math.floor(clock.date.day)))
    : SECOND_AGE_START_DATE.day;
  const validMonth = Number.isFinite(clock.date.monthIndex)
    ? Math.min(11, Math.max(0, Math.floor(clock.date.monthIndex)))
    : SECOND_AGE_START_DATE.monthIndex;
  const validYear = Number.isFinite(clock.date.year)
    ? Math.max(1, Math.floor(clock.date.year))
    : SECOND_AGE_START_DATE.year;

  const cleanDate: SecondAgeDate = {
    year: validYear,
    monthIndex: validMonth,
    day: validDay,
    hour: validHour,
  };

  const startAbs = dateToAbsoluteHours(SECOND_AGE_START_DATE);
  const currentAbs = Math.max(startAbs, dateToAbsoluteHours(cleanDate));
  const synchronizedDate = absoluteHoursToDate(currentAbs);

  return {
    ...clock,
    date: synchronizedDate,
    totalHoursElapsed: currentAbs - startAbs,
  };
}

export function getTimePhase(hour: number): TimePhase {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (h >= 5 && h < 7) return 'Dawn';
  if (h >= 7 && h < 11) return 'Morning';
  if (h >= 11 && h < 14) return 'Midday';
  if (h >= 14 && h < 18) return 'Afternoon';
  if (h >= 18 && h < 21) return 'Dusk';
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

export function advanceClockHours(
  clock: WorldClock,
  hours: number
): {
  nextClock: WorldClock;
  daysPassed: number;
  yearsPassed: number;
  appliedHours: number;
  valid: boolean;
  error?: string;
} {
  const normalized = validateTimeAdvanceHours(hours);
  const syncedClock = repairClockConsistency(clock);

  if (!normalized.valid || normalized.appliedHours === 0) {
    return {
      nextClock: syncedClock,
      daysPassed: 0,
      yearsPassed: 0,
      appliedHours: 0,
      valid: normalized.valid,
      error: normalized.error,
    };
  }

  const appliedHours = normalized.appliedHours;
  const startAbsHours = dateToAbsoluteHours(syncedClock.date);
  const endAbsHours = startAbsHours + appliedHours;
  const nextDate = absoluteHoursToDate(endAbsHours);

  const startDayCount = Math.floor(startAbsHours / 24);
  const endDayCount = Math.floor(endAbsHours / 24);
  const daysPassed = Math.max(0, endDayCount - startDayCount);
  const yearsPassed = Math.max(0, nextDate.year - syncedClock.date.year);

  const nextTotalElapsed = syncedClock.totalHoursElapsed + appliedHours;
  const weatherRoll = nextTotalElapsed % 19;
  let weather = syncedClock.weather;
  if (appliedHours >= 4) {
    if (weatherRoll < 6) weather = 'Clear';
    else if (weatherRoll < 10) weather = 'Overcast';
    else if (weatherRoll < 13) weather = 'Coastal Mist';
    else if (weatherRoll < 16) weather = 'Rain';
    else weather = 'Gale';
  }

  return {
    nextClock: {
      ...syncedClock,
      date: nextDate,
      totalHoursElapsed: nextTotalElapsed,
      weather,
    },
    daysPassed,
    yearsPassed,
    appliedHours,
    valid: true,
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
