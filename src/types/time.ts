export type TimePhase = 'Dawn' | 'Morning' | 'Midday' | 'Afternoon' | 'Dusk' | 'Night';

export type TimeMode = 'strategic' | 'tactical_turn';

export interface SecondAgeDate {
  year: number; // e.g., 3319 (Downfall of Numenor) -> 3441 (Last Alliance)
  monthIndex: number; // 0..11 (Reckoning of Kings / Elven-reckoning)
  day: number; // 1..30
  hour: number; // 0..23
}

export interface TurnState {
  turnNumber: number;
  actorOrder: string[];
  activeActorIndex: number;
  contextLabel: string;
}

export interface WorldClock {
  date: SecondAgeDate;
  totalHoursElapsed: number;
  mode: TimeMode;
  turnState: TurnState | null;
  weather: 'Clear' | 'Coastal Mist' | 'Overcast' | 'Rain' | 'Ash Haze' | 'Gale';
}
