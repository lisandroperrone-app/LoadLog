import {
  Timestamp,
  collection,
  deleteDoc,
  deleteField,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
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
  WeekColumn,
  WeeklyEntry,
} from '../types/tracker';

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const VALID_WEEKDAYS = new Set<WeekdayCode>(WEEKDAY_CODES);

function toSafeId(raw: string, fallbackPrefix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  if (cleaned && SAFE_ID_REGEX.test(cleaned)) return cleaned;
  return `${fallbackPrefix}-${Date.now().toString(36)}`;
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function sanitizeExerciseNotes(notes?: string[]): string[] | undefined {
  if (!notes || notes.length === 0) return undefined;
  const cleaned = notes
    .map((n) => n.trim().slice(0, 200))
    .filter(Boolean)
    .slice(0, 30);
  return cleaned.length > 0 ? cleaned : undefined;
}

export function subscribeToUserTracker(
  uid: string,
  onState: (
    state: TrackerState,
    meta: { hasWeeksLoaded: boolean; hasSheetsLoaded: boolean }
  ) => void
): () => void {
  let sheets: TrackerSheet[] = [];
  let exercises: Exercise[] = [];
  let weeks: WeekColumn[] = [];
  let entries: WeeklyEntry[] = [];
  let sheetsLoaded = false;
  let exercisesLoaded = false;
  let weeksLoaded = false;
  let entriesLoaded = false;

  const emitIfReady = () => {
    if (!sheetsLoaded || !exercisesLoaded || !weeksLoaded || !entriesLoaded) return;
    onState(
      { sheets, exercises, weeks, entries },
      { hasWeeksLoaded: true, hasSheetsLoaded: true }
    );
  };

  const sheetsPath = `users/${uid}/sheets`;
  const exercisesPath = `users/${uid}/exercises`;
  const weeksPath = `users/${uid}/weeks`;
  const entriesPath = `users/${uid}/entries`;

  const unsubSheets = onSnapshot(
    query(collection(db, 'users', uid, 'sheets'), where('ownerId', '==', uid)),
    (snapshot) => {
      const list = snapshot.docs.map((d) => {
        const data = d.data();
        const orderIndex = typeof data.orderIndex === 'number' ? data.orderIndex : 0;
        return {
          id: d.id,
          name: String(data.name ?? 'Hoja 1'),
          createdAt: toIsoString(data.createdAt),
          _orderIndex: orderIndex,
        };
      });
      list.sort((a, b) => a._orderIndex - b._orderIndex);
      sheets = list.map(({ _orderIndex: _, ...rest }) => rest);
      sheetsLoaded = true;
      emitIfReady();
    },
    (error) => handleFirestoreError(error, OperationType.LIST, sheetsPath)
  );

  const unsubExercises = onSnapshot(
    query(collection(db, 'users', uid, 'exercises'), where('ownerId', '==', uid)),
    (snapshot) => {
      const list = snapshot.docs.map((d) => {
        const data = d.data();
        const orderIndex = typeof data.orderIndex === 'number' ? data.orderIndex : 0;
        const rawNotes = Array.isArray(data.notes)
          ? data.notes.filter((n): n is string => typeof n === 'string')
          : undefined;
        const ex: Exercise & { _orderIndex: number } = {
          id: d.id,
          sheetId:
            typeof data.sheetId === 'string' && data.sheetId
              ? data.sheetId
              : DEFAULT_SHEET_ID,
          name: String(data.name ?? 'Exercise'),
          category: (data.category ?? 'Chest') as ExerciseCategory,
          muscle: String(data.muscle ?? ''),
          equipment: (data.equipment ?? 'Barbell') as EquipmentType,
          stepIncrementKg: typeof data.stepIncrementKg === 'number' ? data.stepIncrementKg : 2.5,
          notes: rawNotes && rawNotes.length > 0 ? rawNotes : undefined,
          assignedDay:
            typeof data.assignedDay === 'string' &&
            VALID_WEEKDAYS.has(data.assignedDay as WeekdayCode)
              ? (data.assignedDay as WeekdayCode)
              : undefined,
          parentExerciseId:
            typeof data.parentExerciseId === 'string' && data.parentExerciseId
              ? data.parentExerciseId
              : undefined,
          createdAt: toIsoString(data.createdAt),
          _orderIndex: orderIndex,
        };
        return ex;
      });
      list.sort((a, b) => a._orderIndex - b._orderIndex);
      exercises = list.map(({ _orderIndex: _, ...rest }) => rest);
      exercisesLoaded = true;
      emitIfReady();
    },
    (error) => handleFirestoreError(error, OperationType.LIST, exercisesPath)
  );

  const unsubWeeks = onSnapshot(
    query(collection(db, 'users', uid, 'weeks'), where('ownerId', '==', uid)),
    (snapshot) => {
      const list: WeekColumn[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          startDate: String(data.startDate ?? ''),
        };
      });
      list.sort((a, b) => a.startDate.localeCompare(b.startDate));
      weeks = list;
      weeksLoaded = true;
      emitIfReady();
    },
    (error) => handleFirestoreError(error, OperationType.LIST, weeksPath)
  );

  const unsubEntries = onSnapshot(
    query(collection(db, 'users', uid, 'entries'), where('ownerId', '==', uid)),
    (snapshot) => {
      entries = snapshot.docs.map((d) => {
        const data = d.data();
        const rawMinIcons = Array.isArray(data.minIcons)
          ? (data.minIcons.filter((i): i is EntryIconId => typeof i === 'string') as EntryIconId[])
          : undefined;
        const rawIcons = Array.isArray(data.icons)
          ? (data.icons.filter((i): i is EntryIconId => typeof i === 'string') as EntryIconId[])
          : undefined;
        return {
          id: d.id,
          exerciseId: String(data.exerciseId ?? ''),
          weekId: String(data.weekId ?? ''),
          minWeightKg: typeof data.minWeightKg === 'number' ? data.minWeightKg : 0,
          maxWeightKg: typeof data.maxWeightKg === 'number' ? data.maxWeightKg : 0,
          minIcons: rawMinIcons && rawMinIcons.length > 0 ? rawMinIcons : undefined,
          icons: rawIcons && rawIcons.length > 0 ? rawIcons : undefined,
          notes: typeof data.notes === 'string' && data.notes ? data.notes : undefined,
          updatedAt: toIsoString(data.updatedAt),
        };
      });
      entriesLoaded = true;
      emitIfReady();
    },
    (error) => handleFirestoreError(error, OperationType.LIST, entriesPath)
  );

  return () => {
    unsubSheets();
    unsubExercises();
    unsubWeeks();
    unsubEntries();
  };
}

export async function createSheetDoc(
  uid: string,
  sheet: TrackerSheet,
  orderIndex: number
): Promise<void> {
  const sheetId = toSafeId(sheet.id, 'sheet');
  const path = `users/${uid}/sheets/${sheetId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'sheets', sheetId), {
      name: sheet.name.trim().slice(0, 60) || 'Hoja',
      orderIndex: Math.min(1000, Math.max(0, orderIndex)),
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function renameSheetDoc(
  uid: string,
  sheetId: string,
  name: string
): Promise<void> {
  const safeId = toSafeId(sheetId, 'sheet');
  const path = `users/${uid}/sheets/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'sheets', safeId), {
      name: name.trim().slice(0, 60) || 'Hoja',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function buildExerciseDocPayload(
  uid: string,
  ex: Exercise,
  orderIndex: number
): Record<string, unknown> {
  const cleanNotes = sanitizeExerciseNotes(ex.notes);
  const payload: Record<string, unknown> = {
    sheetId: toSafeId(ex.sheetId ?? DEFAULT_SHEET_ID, 'sheet'),
    name: ex.name.trim().slice(0, 120) || 'Exercise',
    category: ex.category,
    muscle: ex.muscle.trim().slice(0, 120),
    equipment: ex.equipment,
    stepIncrementKg: Math.min(100, Math.max(0.25, ex.stepIncrementKg || 2.5)),
    orderIndex: Math.min(10000, Math.max(0, orderIndex)),
    ownerId: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (cleanNotes) {
    payload.notes = cleanNotes;
  }
  if (ex.assignedDay && VALID_WEEKDAYS.has(ex.assignedDay)) {
    payload.assignedDay = ex.assignedDay;
  }
  if (ex.parentExerciseId) {
    payload.parentExerciseId = toSafeId(ex.parentExerciseId, 'ex');
  }
  return payload;
}

function buildEntryDocPayload(uid: string, en: WeeklyEntry): Record<string, unknown> {
  const minW = Math.min(2000, Math.max(0, en.minWeightKg));
  const maxW = Math.min(2000, Math.max(minW, en.maxWeightKg));
  const cleanMinIcons =
    en.minIcons && en.minIcons.length > 0
      ? Array.from(new Set(en.minIcons)).slice(0, 4)
      : undefined;
  const cleanIcons =
    en.icons && en.icons.length > 0 ? Array.from(new Set(en.icons)).slice(0, 4) : undefined;
  const cleanNotes = en.notes?.trim().slice(0, 200) || undefined;
  const payload: Record<string, unknown> = {
    exerciseId: toSafeId(en.exerciseId, 'ex'),
    weekId: toSafeId(en.weekId, 'wk'),
    minWeightKg: minW,
    maxWeightKg: maxW,
    ownerId: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (cleanMinIcons) payload.minIcons = cleanMinIcons;
  if (cleanIcons) payload.icons = cleanIcons;
  if (cleanNotes) payload.notes = cleanNotes;
  return payload;
}

export async function duplicateSheetDocs(
  uid: string,
  newSheet: TrackerSheet,
  sheetOrderIndex: number,
  clonedExercises: Exercise[],
  exerciseStartOrderIndex: number,
  clonedEntries: WeeklyEntry[]
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const newSheetId = toSafeId(newSheet.id, 'sheet');
    const topLevel = clonedExercises.filter((ex) => !ex.parentExerciseId);
    const alternatives = clonedExercises.filter((ex) => Boolean(ex.parentExerciseId));

    const sheetBatch = writeBatch(db);
    sheetBatch.set(doc(db, 'users', uid, 'sheets', newSheetId), {
      name: newSheet.name.trim().slice(0, 60) || 'Hoja',
      orderIndex: Math.min(1000, Math.max(0, sheetOrderIndex)),
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await sheetBatch.commit();

    for (let i = 0; i < topLevel.length; i += 5) {
      const chunk = topLevel.slice(i, i + 5);
      const batch = writeBatch(db);
      chunk.forEach((ex, idx) => {
        batch.set(
          doc(db, 'users', uid, 'exercises', toSafeId(ex.id, 'ex')),
          buildExerciseDocPayload(uid, ex, exerciseStartOrderIndex + i + idx)
        );
      });
      await batch.commit();
    }

    for (let i = 0; i < alternatives.length; i += 4) {
      const chunk = alternatives.slice(i, i + 4);
      const batch = writeBatch(db);
      chunk.forEach((ex, idx) => {
        batch.set(
          doc(db, 'users', uid, 'exercises', toSafeId(ex.id, 'ex')),
          buildExerciseDocPayload(
            uid,
            ex,
            exerciseStartOrderIndex + topLevel.length + i + idx
          )
        );
      });
      await batch.commit();
    }

    for (let i = 0; i < clonedEntries.length; i += 4) {
      const chunk = clonedEntries.slice(i, i + 4);
      const batch = writeBatch(db);
      for (const en of chunk) {
        batch.set(
          doc(
            db,
            'users',
            uid,
            'entries',
            `${toSafeId(en.exerciseId, 'ex')}__${toSafeId(en.weekId, 'wk')}`
          ),
          buildEntryDocPayload(uid, en)
        );
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSheetDocs(
  uid: string,
  sheetId: string,
  exerciseIdsToDelete: string[],
  entryIdsToDelete: string[]
): Promise<void> {
  const safeSheetId = toSafeId(sheetId, 'sheet');
  const path = `users/${uid}/sheets/${safeSheetId}`;
  try {
    const deleteOps: Array<{ col: 'entries' | 'exercises' | 'sheets'; id: string }> = [
      ...entryIdsToDelete.map((id) => ({ col: 'entries' as const, id })),
      ...exerciseIdsToDelete.map((id) => ({ col: 'exercises' as const, id })),
      { col: 'sheets' as const, id: safeSheetId },
    ];

    for (let i = 0; i < deleteOps.length; i += 400) {
      const chunk = deleteOps.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const item of chunk) {
        batch.delete(doc(db, 'users', uid, item.col, item.id));
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveWeeksBatch(uid: string, weeks: WeekColumn[]): Promise<void> {
  if (weeks.length === 0) return;
  const path = `users/${uid}/weeks`;
  try {
    const batch = writeBatch(db);
    for (const wk of weeks) {
      const weekId = toSafeId(wk.id, 'wk');
      batch.set(doc(db, 'users', uid, 'weeks', weekId), {
        startDate: wk.startDate.slice(0, 10),
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createExerciseDoc(
  uid: string,
  exercise: Exercise,
  orderIndex: number
): Promise<void> {
  const exerciseId = toSafeId(exercise.id, 'ex');
  const path = `users/${uid}/exercises/${exerciseId}`;
  try {
    const payload = buildExerciseDocPayload(uid, exercise, orderIndex);
    await setDoc(doc(db, 'users', uid, 'exercises', exerciseId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateExerciseDoc(
  uid: string,
  exerciseId: string,
  updates: {
    name: string;
    category: ExerciseCategory;
    equipment: EquipmentType;
  }
): Promise<void> {
  const safeId = toSafeId(exerciseId, 'ex');
  const path = `users/${uid}/exercises/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'exercises', safeId), {
      name: updates.name.trim().slice(0, 120) || 'Exercise',
      category: updates.category,
      equipment: updates.equipment,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateExerciseNotesDoc(
  uid: string,
  exerciseId: string,
  notes: string[] | undefined
): Promise<void> {
  const safeId = toSafeId(exerciseId, 'ex');
  const path = `users/${uid}/exercises/${safeId}`;
  try {
    const cleanNotes = sanitizeExerciseNotes(notes);
    await updateDoc(doc(db, 'users', uid, 'exercises', safeId), {
      notes: cleanNotes ? cleanNotes : deleteField(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateExerciseDayDoc(
  uid: string,
  exerciseId: string,
  assignedDay: WeekdayCode | undefined
): Promise<void> {
  const safeId = toSafeId(exerciseId, 'ex');
  const path = `users/${uid}/exercises/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'exercises', safeId), {
      assignedDay:
        assignedDay && VALID_WEEKDAYS.has(assignedDay) ? assignedDay : deleteField(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function pasteExercisesToSheetDocs(
  uid: string,
  clonedExercises: Exercise[],
  exerciseStartOrderIndex: number,
  clonedEntries: WeeklyEntry[]
): Promise<void> {
  if (clonedExercises.length === 0) return;
  const path = `users/${uid}`;
  try {
    const topLevel = clonedExercises.filter((ex) => !ex.parentExerciseId);
    const alternatives = clonedExercises.filter((ex) => Boolean(ex.parentExerciseId));

    for (let i = 0; i < topLevel.length; i += 5) {
      const chunk = topLevel.slice(i, i + 5);
      const batch = writeBatch(db);
      chunk.forEach((ex, idx) => {
        batch.set(
          doc(db, 'users', uid, 'exercises', toSafeId(ex.id, 'ex')),
          buildExerciseDocPayload(uid, ex, exerciseStartOrderIndex + i + idx)
        );
      });
      await batch.commit();
    }

    for (let i = 0; i < alternatives.length; i += 4) {
      const chunk = alternatives.slice(i, i + 4);
      const batch = writeBatch(db);
      chunk.forEach((ex, idx) => {
        batch.set(
          doc(db, 'users', uid, 'exercises', toSafeId(ex.id, 'ex')),
          buildExerciseDocPayload(
            uid,
            ex,
            exerciseStartOrderIndex + topLevel.length + i + idx
          )
        );
      });
      await batch.commit();
    }

    for (let i = 0; i < clonedEntries.length; i += 4) {
      const chunk = clonedEntries.slice(i, i + 4);
      const batch = writeBatch(db);
      for (const en of chunk) {
        batch.set(
          doc(
            db,
            'users',
            uid,
            'entries',
            `${toSafeId(en.exerciseId, 'ex')}__${toSafeId(en.weekId, 'wk')}`
          ),
          buildEntryDocPayload(uid, en)
        );
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function promoteAlternativeDocs(
  uid: string,
  oldParentId: string,
  oldParentOrderIndex: number,
  alternativeId: string,
  altOrderIndex: number,
  siblingIds: string[]
): Promise<void> {
  const path = `users/${uid}/exercises`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid, 'exercises', alternativeId), {
      parentExerciseId: deleteField(),
      orderIndex: oldParentOrderIndex,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', uid, 'exercises', oldParentId), {
      parentExerciseId: alternativeId,
      orderIndex: altOrderIndex,
      updatedAt: serverTimestamp(),
    });
    for (const sibId of siblingIds) {
      batch.update(doc(db, 'users', uid, 'exercises', sibId), {
        parentExerciseId: alternativeId,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAlternativeDocs(
  uid: string,
  alternativeId: string,
  entryIdsToDelete: string[]
): Promise<void> {
  const path = `users/${uid}/exercises/${alternativeId}`;
  try {
    const batch = writeBatch(db);
    for (const entryId of entryIdsToDelete) {
      batch.delete(doc(db, 'users', uid, 'entries', entryId));
    }
    batch.delete(doc(db, 'users', uid, 'exercises', alternativeId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteExerciseDocs(
  uid: string,
  exerciseIdsToDelete: string[],
  entryIdsToDelete: string[]
): Promise<void> {
  const primaryId = exerciseIdsToDelete[0] ?? 'exercise';
  const path = `users/${uid}/exercises/${primaryId}`;
  try {
    const deleteOps: Array<{ col: 'entries' | 'exercises'; id: string }> = [
      ...entryIdsToDelete.map((id) => ({ col: 'entries' as const, id })),
      ...exerciseIdsToDelete.map((id) => ({ col: 'exercises' as const, id })),
    ];

    for (let i = 0; i < deleteOps.length; i += 400) {
      const chunk = deleteOps.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const item of chunk) {
        batch.delete(doc(db, 'users', uid, item.col, item.id));
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertEntryDoc(
  uid: string,
  entry: Omit<WeeklyEntry, 'id' | 'updatedAt'>,
  isExisting: boolean
): Promise<void> {
  const entryId = `${toSafeId(entry.exerciseId, 'ex')}__${toSafeId(entry.weekId, 'wk')}`;
  const path = `users/${uid}/entries/${entryId}`;
  const minW = Math.min(2000, Math.max(0, entry.minWeightKg));
  const maxW = Math.min(2000, Math.max(minW, entry.maxWeightKg));
  const cleanMinIcons =
    entry.minIcons && entry.minIcons.length > 0
      ? Array.from(new Set(entry.minIcons)).slice(0, 4)
      : undefined;
  const cleanIcons =
    entry.icons && entry.icons.length > 0 ? Array.from(new Set(entry.icons)).slice(0, 4) : undefined;
  const cleanNotes = entry.notes?.trim().slice(0, 200) || undefined;

  try {
    if (isExisting) {
      await updateDoc(doc(db, 'users', uid, 'entries', entryId), {
        minWeightKg: minW,
        maxWeightKg: maxW,
        minIcons: cleanMinIcons ? cleanMinIcons : deleteField(),
        icons: cleanIcons ? cleanIcons : deleteField(),
        notes: cleanNotes ? cleanNotes : deleteField(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const payload: Record<string, unknown> = {
        exerciseId: toSafeId(entry.exerciseId, 'ex'),
        weekId: toSafeId(entry.weekId, 'wk'),
        minWeightKg: minW,
        maxWeightKg: maxW,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (cleanMinIcons) payload.minIcons = cleanMinIcons;
      if (cleanIcons) payload.icons = cleanIcons;
      if (cleanNotes) payload.notes = cleanNotes;
      await setDoc(doc(db, 'users', uid, 'entries', entryId), payload);
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteEntryDoc(
  uid: string,
  exerciseId: string,
  weekId: string
): Promise<void> {
  const entryId = `${toSafeId(exerciseId, 'ex')}__${toSafeId(weekId, 'wk')}`;
  const path = `users/${uid}/entries/${entryId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'entries', entryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function replaceTrackerStateDocs(
  uid: string,
  currentState: TrackerState,
  nextState: TrackerState
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const deleteOps: Array<{ col: 'entries' | 'exercises' | 'weeks' | 'sheets'; id: string }> = [
      ...currentState.entries.map((e) => ({ col: 'entries' as const, id: e.id })),
      ...currentState.exercises.map((e) => ({ col: 'exercises' as const, id: e.id })),
      ...currentState.weeks.map((w) => ({ col: 'weeks' as const, id: w.id })),
      ...currentState.sheets.map((s) => ({ col: 'sheets' as const, id: s.id })),
    ];

    for (let i = 0; i < deleteOps.length; i += 400) {
      const chunk = deleteOps.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const item of chunk) {
        batch.delete(doc(db, 'users', uid, item.col, item.id));
      }
      await batch.commit();
    }

    const topLevelExercises = nextState.exercises.filter((ex) => !ex.parentExerciseId);
    const altExercises = nextState.exercises.filter((ex) => Boolean(ex.parentExerciseId));

    const metaOps: Array<() => { ref: ReturnType<typeof doc>; data: Record<string, unknown> }> = [
      ...nextState.sheets.map((sh, idx) => () => ({
        ref: doc(db, 'users', uid, 'sheets', toSafeId(sh.id, 'sheet')),
        data: {
          name: sh.name.trim().slice(0, 60) || 'Hoja',
          orderIndex: idx,
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      })),
      ...nextState.weeks.map((wk) => () => ({
        ref: doc(db, 'users', uid, 'weeks', toSafeId(wk.id, 'wk')),
        data: {
          startDate: wk.startDate.slice(0, 10),
          ownerId: uid,
          createdAt: serverTimestamp(),
        },
      })),
    ];

    for (let i = 0; i < metaOps.length; i += 400) {
      const chunk = metaOps.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const build of chunk) {
        const { ref, data } = build();
        batch.set(ref, data);
      }
      await batch.commit();
    }

    for (let i = 0; i < topLevelExercises.length; i += 5) {
      const chunk = topLevelExercises.slice(i, i + 5);
      const batch = writeBatch(db);
      chunk.forEach((ex, idx) => {
        batch.set(
          doc(db, 'users', uid, 'exercises', toSafeId(ex.id, 'ex')),
          buildExerciseDocPayload(uid, ex, i + idx)
        );
      });
      await batch.commit();
    }

    for (let i = 0; i < altExercises.length; i += 4) {
      const chunk = altExercises.slice(i, i + 4);
      const batch = writeBatch(db);
      chunk.forEach((ex, idx) => {
        batch.set(
          doc(db, 'users', uid, 'exercises', toSafeId(ex.id, 'ex')),
          buildExerciseDocPayload(uid, ex, topLevelExercises.length + i + idx)
        );
      });
      await batch.commit();
    }

    for (let i = 0; i < nextState.entries.length; i += 4) {
      const chunk = nextState.entries.slice(i, i + 4);
      const batch = writeBatch(db);
      for (const en of chunk) {
        batch.set(
          doc(
            db,
            'users',
            uid,
            'entries',
            `${toSafeId(en.exerciseId, 'ex')}__${toSafeId(en.weekId, 'wk')}`
          ),
          buildEntryDocPayload(uid, en)
        );
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
