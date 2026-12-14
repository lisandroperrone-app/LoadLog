export type ExerciseCategory =
  | 'Chest'
  | 'Back'
  | 'Shoulders'
  | 'Legs'
  | 'Arms'
  | 'Core';

export type EquipmentType = 'Barbell' | 'Dumbbell' | 'Machine' | 'Cable' | 'Bodyweight';

export type EntryIconId = 'failure' | 'step_regression' | 'next_up' | 'next_down';

export type WeekdayCode = 'L' | 'M' | 'Mi' | 'J' | 'V' | 'S' | 'D';

export const WEEKDAY_CODES: readonly WeekdayCode[] = ['L', 'M', 'Mi', 'J', 'V', 'S', 'D'];

export const DEFAULT_SHEET_ID = 'sheet-1';

export interface TrackerSheet {
  id: string;
  name: string;
  createdAt: string;
}

export interface Exercise {
  id: string;
  sheetId?: string;
  name: string;
  category: ExerciseCategory;
  muscle: string;
  equipment: EquipmentType;
  stepIncrementKg: number;
  notes?: string[];
  assignedDay?: WeekdayCode;
  parentExerciseId?: string;
  createdAt: string;
}

export interface WeekColumn {
  id: string; // e.g. '2026-W47'
  startDate: string; // ISO YYYY-MM-DD (Monday)
}

export interface WeeklyEntry {
  id: string;
  exerciseId: string;
  weekId: string;
  minWeightKg: number;
  maxWeightKg: number;
  minIcons?: EntryIconId[];
  icons?: EntryIconId[];
  notes?: string;
  updatedAt: string;
}

export interface TrackerState {
  sheets: TrackerSheet[];
  exercises: Exercise[];
  weeks: WeekColumn[];
  entries: WeeklyEntry[];
}
