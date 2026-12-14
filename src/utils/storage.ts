import { createDefaultSheet, createEmptyState } from '../data/seedData';
import {
  DEFAULT_SHEET_ID,
  EntryIconId,
  EquipmentType,
  Exercise,
  ExerciseCategory,
  TrackerSheet,
  TrackerState,
  WEEKDAY_CODES,
  WeekdayCode,
  WeeklyEntry,
} from '../types/tracker';
import { formatShortDate, formatWeightValue } from './weight';

const STORAGE_KEY = 'loadlog.tracker.v4';

const VALID_ICONS = new Set<EntryIconId>([
  'failure',
  'step_regression',
  'next_up',
  'next_down',
]);

const VALID_CATEGORIES = new Set<ExerciseCategory>([
  'Chest',
  'Back',
  'Shoulders',
  'Legs',
  'Arms',
  'Core',
]);

const VALID_WEEKDAYS = new Set<WeekdayCode>(WEEKDAY_CODES);

function normalizeCategory(raw: unknown): ExerciseCategory {
  if (typeof raw === 'string' && VALID_CATEGORIES.has(raw as ExerciseCategory)) {
    return raw as ExerciseCategory;
  }
  if (raw === 'Push') return 'Chest';
  if (raw === 'Pull') return 'Back';
  return 'Chest';
}

function normalizeExercises(rawExercises: unknown[]): Exercise[] {
  return rawExercises
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => {
      const rawNotes = Array.isArray(item.notes)
        ? item.notes
            .filter((n): n is string => typeof n === 'string')
            .map((n) => n.trim())
            .filter(Boolean)
        : typeof item.notes === 'string' && item.notes.trim()
        ? [item.notes.trim()]
        : undefined;

      return {
        id: String(item.id ?? `ex-${Date.now().toString(36)}`),
        sheetId:
          typeof item.sheetId === 'string' && item.sheetId
            ? item.sheetId
            : DEFAULT_SHEET_ID,
        name: String(item.name ?? 'Exercise'),
        category: normalizeCategory(item.category ?? item.split),
        muscle: String(item.muscle ?? ''),
        equipment: (typeof item.equipment === 'string' ? item.equipment : 'Barbell') as EquipmentType,
        stepIncrementKg: typeof item.stepIncrementKg === 'number' ? item.stepIncrementKg : 2.5,
        notes: rawNotes && rawNotes.length > 0 ? rawNotes : undefined,
        assignedDay:
          typeof item.assignedDay === 'string' && VALID_WEEKDAYS.has(item.assignedDay as WeekdayCode)
            ? (item.assignedDay as WeekdayCode)
            : undefined,
        parentExerciseId:
          typeof item.parentExerciseId === 'string' && item.parentExerciseId
            ? item.parentExerciseId
            : undefined,
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
      };
    });
}

function normalizeSheets(rawSheets: unknown): TrackerSheet[] {
  if (!Array.isArray(rawSheets) || rawSheets.length === 0) {
    return [createDefaultSheet()];
  }
  const parsed = rawSheets
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      id: typeof item.id === 'string' && item.id ? item.id : `sheet-${idx + 1}`,
      name: typeof item.name === 'string' && item.name.trim() ? item.name.trim() : `Hoja ${idx + 1}`,
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
    }));
  return parsed.length > 0 ? parsed : [createDefaultSheet()];
}

function normalizeEntries(rawEntries: unknown[]): WeeklyEntry[] {
  return rawEntries
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => {
      const legacyWeight = typeof item.weightKg === 'number' ? item.weightKg : 0;
      const minW = typeof item.minWeightKg === 'number' ? item.minWeightKg : legacyWeight;
      const maxW = typeof item.maxWeightKg === 'number' ? item.maxWeightKg : legacyWeight;
      const parseIconList = (raw: unknown): EntryIconId[] | undefined => {
        if (!Array.isArray(raw)) return undefined;
        const cleaned = Array.from(
          new Set(
            raw.filter(
              (icon): icon is EntryIconId =>
                typeof icon === 'string' && VALID_ICONS.has(icon as EntryIconId)
            )
          )
        );
        return cleaned.length > 0 ? cleaned : undefined;
      };
      const rawMinIcons = parseIconList(item.minIcons);
      const rawIcons = parseIconList(item.icons);
      return {
        id: String(item.id ?? `${item.exerciseId}__${item.weekId}`),
        exerciseId: String(item.exerciseId ?? ''),
        weekId: String(item.weekId ?? ''),
        minWeightKg: Math.min(minW, maxW),
        maxWeightKg: Math.max(minW, maxW),
        minIcons: rawMinIcons,
        icons: rawIcons,
        notes: typeof item.notes === 'string' ? item.notes : undefined,
        updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
      };
    });
}

export function normalizeTrackerState(parsed: Partial<TrackerState>): TrackerState | null {
  if (
    !parsed ||
    !Array.isArray(parsed.exercises) ||
    !Array.isArray(parsed.weeks) ||
    !Array.isArray(parsed.entries)
  ) {
    return null;
  }
  const sheets = normalizeSheets(parsed.sheets);
  const validSheetIds = new Set(sheets.map((s) => s.id));
  const fallbackSheetId = sheets[0].id;
  const exercises = normalizeExercises(parsed.exercises).map((ex) => ({
    ...ex,
    sheetId: ex.sheetId && validSheetIds.has(ex.sheetId) ? ex.sheetId : fallbackSheetId,
  }));
  return {
    sheets,
    exercises,
    weeks: parsed.weeks,
    entries: normalizeEntries(parsed.entries),
  };
}

export function loadTrackerState(): TrackerState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createEmptyState();
    }
    const parsed = JSON.parse(raw) as Partial<TrackerState>;
    return normalizeTrackerState(parsed) ?? createEmptyState();
  } catch {
    return createEmptyState();
  }
}

export function saveTrackerState(state: TrackerState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage quota exceeded or unavailable
  }
}

export function exportStateAsJson(state: TrackerState): void {
  const payload = JSON.stringify(state, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  triggerDownload(blob, `loadlog-backup-${new Date().toISOString().slice(0, 10)}.json`);
}

export function exportMatrixAsCsv(state: TrackerState): void {
  const escapeCsv = (value: string) => {
    if (value.includes(',') || value.includes('"') || value.includes('\n')) {
      return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
  };

  const entryMap = new Map<string, WeeklyEntry>();
  for (const entry of state.entries) {
    entryMap.set(`${entry.exerciseId}__${entry.weekId}`, entry);
  }

  const sheetNameById = new Map<string, string>();
  for (const sheet of state.sheets) {
    sheetNameById.set(sheet.id, sheet.name);
  }

  const headers = [
    'Sheet',
    'Exercise',
    'Category',
    'Equipment',
    ...state.weeks.map((w) => `${formatShortDate(w.startDate)} (Min-Max kg)`),
  ];

  const rows = state.exercises.map((ex) => {
    const sheetName = sheetNameById.get(ex.sheetId ?? DEFAULT_SHEET_ID) ?? 'Hoja 1';
    const weekCells = state.weeks.map((w) => {
      const entry = entryMap.get(`${ex.id}__${w.id}`);
      if (!entry) return '';
      const minStr = formatWeightValue(entry.minWeightKg);
      const maxStr = formatWeightValue(entry.maxWeightKg);
      return minStr === maxStr ? minStr : `${minStr}-${maxStr}`;
    });
    return [sheetName, ex.name, ex.category, ex.equipment, ...weekCells].map(escapeCsv).join(',');
  });

  const csv = [headers.map(escapeCsv).join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `loadlog-weekly-weights-${new Date().toISOString().slice(0, 10)}.csv`);
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
