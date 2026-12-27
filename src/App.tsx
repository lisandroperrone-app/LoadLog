import { useEffect, useRef, useState } from 'react';
import {
  User,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import { BarChart3, Database, Dumbbell, Lock, LogOut } from 'lucide-react';
import { BackupPanel } from './components/BackupPanel';
import { ExerciseWeightsView } from './components/ExerciseWeightsView';
import { LogWeightModal } from './components/LogWeightModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { ProgressionChart } from './components/ProgressionChart';
import { NavSection, TopBar } from './components/TopBar';
import { WeeklyMatrix } from './components/WeeklyMatrix';
import { createDefaultSheet, createEmptyState, createStarterState } from './data/seedData';
import { AUTHORIZED_OWNER_EMAIL, auth, googleProvider } from './firebase';
import {
  createExerciseDoc,
  createSheetDoc,
  deleteAlternativeDocs,
  deleteEntryDoc,
  deleteExerciseDocs,
  deleteSheetDocs,
  duplicateSheetDocs,
  pasteExercisesToSheetDocs,
  promoteAlternativeDocs,
  renameSheetDoc,
  replaceTrackerStateDocs,
  saveWeeksBatch,
  subscribeToUserTracker,
  updateExerciseDayDoc,
  updateExerciseDoc,
  updateExerciseNotesDoc,
  upsertEntryDoc,
} from './services/firestoreTracker';
import {
  DEFAULT_SHEET_ID,
  EquipmentType,
  Exercise,
  ExerciseCategory,
  TrackerSheet,
  TrackerState,
  WeekdayCode,
  WeeklyEntry,
} from './types/tracker';
import { loadTrackerState, saveTrackerState } from './utils/storage';
import {
  addDaysIso,
  getIsoWeekId,
  getMondayOfIsoWeek,
  getWeekdayCodeFromDate,
  getWeekdayCodeFromIso,
} from './utils/weight';

function getDefaultActiveWeekId(next: TrackerState): string {
  const loggedWeekIds = new Set(next.entries.map((e) => e.weekId));
  const latestLogged = [...next.weeks].reverse().find((w) => loggedWeekIds.has(w.id));
  return latestLogged?.id ?? next.weeks[0]?.id ?? '';
}

function getLatestSheetId(sheets: TrackerSheet[]): string {
  if (sheets.length === 0) return DEFAULT_SHEET_ID;
  let latest = sheets[sheets.length - 1];
  let latestTime = Date.parse(latest.createdAt);
  for (let i = sheets.length - 2; i >= 0; i--) {
    const candidate = sheets[i];
    const t = Date.parse(candidate.createdAt);
    if (!Number.isNaN(t) && (Number.isNaN(latestTime) || t > latestTime)) {
      latest = candidate;
      latestTime = t;
    }
  }
  return latest.id;
}

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    nav.standalone === true
  );
}

function formatGoogleAuthError(err: unknown): string {
  const firebaseErr = err as { code?: string } | null;
  const code = firebaseErr?.code ?? '';

  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Inicio de sesión cancelado.';
  }
  if (code === 'auth/popup-blocked') {
    return 'El navegador bloqueó la ventana de Google. Permite las ventanas emergentes e intenta de nuevo.';
  }
  if (code === 'auth/unauthorized-domain') {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'este dominio';
    return `El dominio "${host}" no está autorizado en Firebase Authentication. Agrégalo en Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (code === 'auth/network-request-failed') {
    return 'Error de conexión al conectar con Google. Revisa tu internet e intenta nuevamente.';
  }
  if (code === 'auth/web-storage-unsupported') {
    return 'El navegador bloqueó el almacenamiento local necesario para iniciar sesión (revisa el modo privado o bloqueo de cookies).';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'El inicio de sesión con Google no está habilitado en Firebase Authentication.';
  }
  if (code === 'auth/operation-not-supported-in-this-environment') {
    return 'Este entorno no admite ventanas emergentes de Google. Prueba abrir LoadLog directamente en Safari o Chrome.';
  }
  return `No se pudo iniciar sesión con Google${code ? ` (${code})` : ''}. Intenta nuevamente.`;
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authErrorCode, setAuthErrorCode] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const [state, setState] = useState<TrackerState>(() => loadTrackerState());
  const [cloudReady, setCloudReady] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<NavSection>('grid');
  const [activeSheetId, setActiveSheetId] = useState<string>(
    () => getLatestSheetId(state.sheets)
  );
  const [categoryFilter, setCategoryFilter] = useState<ExerciseCategory | 'All'>('All');
  const [dayFilter, setDayFilter] = useState<WeekdayCode | 'All'>('All');
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>(
    () => state.exercises[0]?.id ?? ''
  );
  const [activeWeekId, setActiveWeekId] = useState<string>(() => getDefaultActiveWeekId(state));

  const [logModal, setLogModal] = useState<{
    isOpen: boolean;
    exerciseId?: string;
    weekId?: string;
    createExercise?: boolean;
    parentExerciseId?: string;
  }>({ isOpen: false });
  const [detailExerciseId, setDetailExerciseId] = useState<string | null>(null);
  const [expandedExerciseIds, setExpandedExerciseIds] = useState<string[]>([]);

  const seededSheetsRef = useRef<Set<string>>(new Set());
  const seededWeeksRef = useRef<Set<string>>(new Set());
  const initialHydratedRef = useRef(false);

  const isAuthorized = Boolean(
    user &&
      user.emailVerified &&
      user.email?.toLowerCase() === AUTHORIZED_OWNER_EMAIL.toLowerCase()
  );

  useEffect(() => {
    let active = true;

    getRedirectResult(auth).catch((err) => {
      if (!active) return;
      console.error('Google redirect result error:', err);
      const code = (err as { code?: string } | null)?.code ?? null;
      setAuthErrorCode(code);
      setAuthError(formatGoogleAuthError(err));
    });

    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setAuthError(null);
        setAuthErrorCode(null);
      } else {
        setCloudReady(false);
        initialHydratedRef.current = false;
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!isAuthorized || !user) {
      setCloudReady(false);
      return;
    }

    const uid = user.uid;
    const unsubscribe = subscribeToUserTracker(uid, (nextState, meta) => {
      let resolvedState = nextState;

      if (
        meta.hasSheetsLoaded &&
        resolvedState.sheets.length === 0 &&
        !seededSheetsRef.current.has(uid)
      ) {
        seededSheetsRef.current.add(uid);
        const defaultSheet = createDefaultSheet();
        resolvedState = {
          ...resolvedState,
          sheets: [defaultSheet],
        };
        void createSheetDoc(uid, defaultSheet, 0).catch(() => {
          setSyncError('No se pudo inicializar la hoja principal en la nube.');
        });
      }

      if (
        meta.hasWeeksLoaded &&
        resolvedState.weeks.length === 0 &&
        !seededWeeksRef.current.has(uid)
      ) {
        seededWeeksRef.current.add(uid);
        const initialWeeks = createEmptyState().weeks;
        resolvedState = {
          ...resolvedState,
          weeks: initialWeeks,
        };
        void saveWeeksBatch(uid, initialWeeks).catch(() => {
          setSyncError('No se pudieron inicializar las semanas en la nube.');
        });
      }

      setState(resolvedState);
      saveTrackerState(resolvedState);
      setCloudReady(true);

      if (!initialHydratedRef.current) {
        initialHydratedRef.current = true;
        const initialSheetId = getLatestSheetId(resolvedState.sheets);
        setActiveSheetId(initialSheetId);
        const firstInSheet = resolvedState.exercises.find(
          (ex) => (ex.sheetId ?? DEFAULT_SHEET_ID) === initialSheetId
        );
        setSelectedExerciseId(firstInSheet?.id ?? '');
        setActiveWeekId(getDefaultActiveWeekId(resolvedState));
      }
    });

    return unsubscribe;
  }, [isAuthorized, user]);

  useEffect(() => {
    if (
      state.sheets.length > 0 &&
      !state.sheets.some((sheet) => sheet.id === activeSheetId)
    ) {
      setActiveSheetId(getLatestSheetId(state.sheets));
    }
  }, [state.sheets, activeSheetId]);

  const sheetExercises = state.exercises.filter(
    (ex) => (ex.sheetId ?? DEFAULT_SHEET_ID) === activeSheetId
  );

  useEffect(() => {
    if (
      sheetExercises.length > 0 &&
      !sheetExercises.some((ex) => ex.id === selectedExerciseId)
    ) {
      setSelectedExerciseId(sheetExercises[0].id);
    } else if (sheetExercises.length === 0 && selectedExerciseId !== '') {
      setSelectedExerciseId('');
    }
  }, [sheetExercises, selectedExerciseId]);

  useEffect(() => {
    if (
      state.weeks.length > 0 &&
      !state.weeks.some((wk) => wk.id === activeWeekId)
    ) {
      setActiveWeekId(state.weeks[0].id);
    }
  }, [state.weeks, activeWeekId]);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthErrorCode(null);
    setIsSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error('Google sign-in error:', err);
      const code = (err as { code?: string } | null)?.code ?? '';
      const isTopLevelWindow =
        typeof window !== 'undefined' && window.self === window.top;
      const shouldTryRedirectFallback =
        isTopLevelWindow &&
        (code === 'auth/operation-not-supported-in-this-environment' ||
          (isStandaloneMode() &&
            (code === 'auth/popup-blocked' || code === 'auth/internal-error')));

      if (shouldTryRedirectFallback) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          console.error('Google redirect fallback error:', redirectErr);
          const redirectCode = (redirectErr as { code?: string } | null)?.code ?? null;
          setAuthErrorCode(redirectCode);
          setAuthError(formatGoogleAuthError(redirectErr));
          return;
        }
      }

      setAuthErrorCode(code || null);
      setAuthError(formatGoogleAuthError(err));
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleGoogleRedirectSignIn = async () => {
    setAuthError(null);
    setAuthErrorCode(null);
    setIsSigningIn(true);
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (err) {
      console.error('Google redirect sign-in error:', err);
      const code = (err as { code?: string } | null)?.code ?? null;
      setAuthErrorCode(code);
      setAuthError(formatGoogleAuthError(err));
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch {
      setAuthError('No se pudo cerrar la sesión.');
    }
  };

  const handleNavigate = (section: NavSection) => {
    setActiveSection(section);
    if (section === 'grid') {
      setDetailExerciseId(null);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleAppendWeeks = (count = 2) => {
    if (!user || !isAuthorized) return;
    const nextWeeks = [...state.weeks];
    const addedWeeks = [];
    for (let i = 0; i < count; i++) {
      const lastWeek = nextWeeks[nextWeeks.length - 1];
      const nextMonday = lastWeek
        ? addDaysIso(lastWeek.startDate, 7)
        : getMondayOfIsoWeek(new Date());
      const nextWeek = {
        id: getIsoWeekId(nextMonday),
        startDate: nextMonday,
      };
      if (!nextWeeks.some((w) => w.id === nextWeek.id)) {
        nextWeeks.push(nextWeek);
        addedWeeks.push(nextWeek);
      }
    }
    if (addedWeeks.length === 0) return;

    setState((prev) => ({
      ...prev,
      weeks: nextWeeks,
    }));
    void saveWeeksBatch(user.uid, addedWeeks).catch(() => {
      setSyncError('No se pudieron guardar las nuevas semanas en la nube.');
    });
  };

  const handleSaveEntry = (entryData: Omit<WeeklyEntry, 'id' | 'updatedAt'>) => {
    if (!user || !isAuthorized) return;
    const id = `${entryData.exerciseId}__${entryData.weekId}`;
    const now = new Date();
    const nowIso = now.toISOString();
    const entryDay = getWeekdayCodeFromDate(now);
    const exists = state.entries.some(
      (e) => e.exerciseId === entryData.exerciseId && e.weekId === entryData.weekId
    );

    setState((prev) => {
      const nextEntries = exists
        ? prev.entries.map((e) =>
            e.exerciseId === entryData.exerciseId && e.weekId === entryData.weekId
              ? { ...e, ...entryData, updatedAt: nowIso }
              : e
          )
        : [...prev.entries, { id, ...entryData, updatedAt: nowIso }];
      const nextExercises = prev.exercises.map((ex) =>
        ex.id === entryData.exerciseId ? { ...ex, assignedDay: entryDay } : ex
      );
      return { ...prev, exercises: nextExercises, entries: nextEntries };
    });
    setSelectedExerciseId(entryData.exerciseId);
    setActiveWeekId(entryData.weekId);

    void upsertEntryDoc(user.uid, entryData, exists).catch(() => {
      setSyncError('Error al guardar el peso en la nube.');
    });
    void updateExerciseDayDoc(user.uid, entryData.exerciseId, entryDay).catch(() => {
      setSyncError('Error al actualizar el día del ejercicio en la nube.');
    });
  };

  const handleDeleteEntry = (exerciseId: string, weekId: string) => {
    if (!user || !isAuthorized) return;
    const remainingEntries = state.entries.filter(
      (e) => !(e.exerciseId === exerciseId && e.weekId === weekId)
    );
    let latestRemaining: WeeklyEntry | null = null;
    let latestTime = -Infinity;
    for (const entry of remainingEntries) {
      if (entry.exerciseId !== exerciseId) continue;
      const t = Date.parse(entry.updatedAt);
      const score = Number.isNaN(t) ? 0 : t;
      if (score >= latestTime) {
        latestTime = score;
        latestRemaining = entry;
      }
    }
    const nextDay = latestRemaining
      ? getWeekdayCodeFromIso(latestRemaining.updatedAt)
      : undefined;

    setState((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex) =>
        ex.id === exerciseId ? { ...ex, assignedDay: nextDay } : ex
      ),
      entries: prev.entries.filter(
        (e) => !(e.exerciseId === exerciseId && e.weekId === weekId)
      ),
    }));
    void deleteEntryDoc(user.uid, exerciseId, weekId).catch(() => {
      setSyncError('Error al eliminar el registro en la nube.');
    });
    void updateExerciseDayDoc(user.uid, exerciseId, nextDay).catch(() => {
      setSyncError('Error al actualizar el día del ejercicio en la nube.');
    });
  };

  const createExerciseRecord = (
    input: Omit<Exercise, 'id' | 'createdAt'>
  ): Exercise => {
    const slug = input.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 24);
    return {
      ...input,
      id: `ex-${slug || 'lift'}-${Date.now().toString(36)}`,
      createdAt: new Date().toISOString(),
    };
  };

  const handleAddExercise = (input: Omit<Exercise, 'id' | 'createdAt'>) => {
    const created = createExerciseRecord({
      ...input,
      sheetId: input.sheetId ?? activeSheetId,
    });
    const nextOrderIndex = state.exercises.length;
    setState((prev) => ({
      ...prev,
      exercises: [...prev.exercises, created],
    }));
    if (created.parentExerciseId) {
      setExpandedExerciseIds((prev) =>
        prev.includes(created.parentExerciseId!)
          ? prev
          : [...prev, created.parentExerciseId!]
      );
    } else {
      setSelectedExerciseId(created.id);
    }

    if (user && isAuthorized) {
      void createExerciseDoc(user.uid, created, nextOrderIndex).catch(() => {
        setSyncError('Error al crear el ejercicio en la nube.');
      });
    }
    return created;
  };

  const handleToggleExpandExercise = (exerciseId: string) => {
    setExpandedExerciseIds((prev) =>
      prev.includes(exerciseId)
        ? prev.filter((id) => id !== exerciseId)
        : [...prev, exerciseId]
    );
  };

  const handleDeleteAlternative = (alternativeId: string) => {
    if (!user || !isAuthorized) return;
    const target = state.exercises.find((ex) => ex.id === alternativeId);
    if (!target) return;

    const entryIdsToDelete = state.entries
      .filter((entry) => entry.exerciseId === alternativeId)
      .map((entry) => entry.id);

    setState((prev) => ({
      ...prev,
      exercises: prev.exercises.filter((ex) => ex.id !== alternativeId),
      entries: prev.entries.filter((entry) => entry.exerciseId !== alternativeId),
    }));
    if (selectedExerciseId === alternativeId) {
      setSelectedExerciseId(target.parentExerciseId ?? state.exercises[0]?.id ?? '');
    }
    if (detailExerciseId === alternativeId) {
      setDetailExerciseId(null);
    }

    void deleteAlternativeDocs(user.uid, alternativeId, entryIdsToDelete).catch(() => {
      setSyncError('Error al eliminar la alternativa en la nube.');
    });
  };

  const handlePromoteAlternative = (alternativeId: string) => {
    if (!user || !isAuthorized) return;
    const altIndex = state.exercises.findIndex((ex) => ex.id === alternativeId);
    const alt = altIndex >= 0 ? state.exercises[altIndex] : undefined;
    if (!alt || !alt.parentExerciseId) return;

    const oldParentId = alt.parentExerciseId;
    const oldParentIndex = state.exercises.findIndex((ex) => ex.id === oldParentId);
    const oldParent = oldParentIndex >= 0 ? state.exercises[oldParentIndex] : undefined;
    if (!oldParent) return;

    const siblingIds = state.exercises
      .filter((ex) => ex.parentExerciseId === oldParentId && ex.id !== alternativeId)
      .map((ex) => ex.id);

    setState((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex) => {
        if (ex.id === oldParentId) {
          return { ...alt, parentExerciseId: undefined };
        }
        if (ex.id === alternativeId) {
          return { ...oldParent, parentExerciseId: alternativeId };
        }
        if (ex.parentExerciseId === oldParentId) {
          return { ...ex, parentExerciseId: alternativeId };
        }
        return ex;
      }),
    }));

    setExpandedExerciseIds((prev) =>
      prev.map((id) => (id === oldParentId ? alternativeId : id))
    );
    if (selectedExerciseId === oldParentId) {
      setSelectedExerciseId(alternativeId);
    }

    void promoteAlternativeDocs(
      user.uid,
      oldParentId,
      oldParentIndex,
      alternativeId,
      altIndex,
      siblingIds
    ).catch(() => {
      setSyncError('Error al cambiar el ejercicio principal en la nube.');
    });
  };

  const handleUpdateExercise = (
    exerciseId: string,
    updates: { name: string; category: ExerciseCategory; equipment: EquipmentType }
  ) => {
    if (!user || !isAuthorized) return;
    const trimmedName = updates.name.trim().slice(0, 120);
    if (!trimmedName) return;

    setState((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex) =>
        ex.id === exerciseId
          ? {
              ...ex,
              name: trimmedName,
              category: updates.category,
              equipment: updates.equipment,
            }
          : ex
      ),
    }));

    void updateExerciseDoc(user.uid, exerciseId, {
      name: trimmedName,
      category: updates.category,
      equipment: updates.equipment,
    }).catch(() => {
      setSyncError('Error al actualizar el ejercicio en la nube.');
    });
  };

  const handlePasteExerciseToSheet = async (
    exerciseId: string,
    targetSheetId: string
  ): Promise<{ targetSheetName: string } | null> => {
    if (!user || !isAuthorized) return null;
    const sourceExercise = state.exercises.find((ex) => ex.id === exerciseId);
    const targetSheet = state.sheets.find((s) => s.id === targetSheetId);
    if (!sourceExercise || !targetSheet) return null;

    const nowIso = new Date().toISOString();
    const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

    const sourceExercises = sourceExercise.parentExerciseId
      ? [sourceExercise]
      : [
          sourceExercise,
          ...state.exercises.filter((ex) => ex.parentExerciseId === sourceExercise.id),
        ];

    const idMap = new Map<string, string>();
    sourceExercises.forEach((ex, idx) => {
      const prefix = ex.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 56) || 'ex';
      idMap.set(ex.id, `${prefix}-p${idx}-${stamp}`);
    });

    const clonedExercises: Exercise[] = sourceExercises.map((ex) => ({
      ...ex,
      id: idMap.get(ex.id)!,
      sheetId: targetSheetId,
      parentExerciseId:
        !sourceExercise.parentExerciseId && ex.parentExerciseId
          ? idMap.get(ex.parentExerciseId)
          : undefined,
      createdAt: nowIso,
    }));

    const validWeekIds = new Set(state.weeks.map((w) => w.id));
    const clonedEntries: WeeklyEntry[] = state.entries
      .filter((en) => idMap.has(en.exerciseId) && validWeekIds.has(en.weekId))
      .map((en) => {
        const nextExId = idMap.get(en.exerciseId)!;
        return {
          ...en,
          id: `${nextExId}__${en.weekId}`,
          exerciseId: nextExId,
          updatedAt: nowIso,
        };
      });

    const startOrderIndex = state.exercises.length;
    const clonedExIds = new Set(clonedExercises.map((ex) => ex.id));
    const clonedEntryIds = new Set(clonedEntries.map((en) => en.id));

    setState((prev) => ({
      ...prev,
      exercises: [...prev.exercises, ...clonedExercises],
      entries: [...prev.entries, ...clonedEntries],
    }));

    try {
      await pasteExercisesToSheetDocs(
        user.uid,
        clonedExercises,
        startOrderIndex,
        clonedEntries
      );
      setSyncError(null);
      return { targetSheetName: targetSheet.name };
    } catch {
      setState((prev) => ({
        ...prev,
        exercises: prev.exercises.filter((ex) => !clonedExIds.has(ex.id)),
        entries: prev.entries.filter((en) => !clonedEntryIds.has(en.id)),
      }));
      setSyncError('Error al pegar el ejercicio en la nueva hoja.');
      return null;
    }
  };

  const handleDeleteExercise = (exerciseId: string) => {
    if (!user || !isAuthorized) return;
    const target = state.exercises.find((ex) => ex.id === exerciseId);
    if (!target) return;

    const targetSheetId = target.sheetId ?? DEFAULT_SHEET_ID;
    const childAltIds = state.exercises
      .filter(
        (ex) =>
          ex.parentExerciseId === exerciseId &&
          (ex.sheetId ?? DEFAULT_SHEET_ID) === targetSheetId
      )
      .map((ex) => ex.id);
    const exerciseIdsToDelete = [exerciseId, ...childAltIds];
    const deleteExSet = new Set(exerciseIdsToDelete);
    const entryIdsToDelete = state.entries
      .filter((entry) => deleteExSet.has(entry.exerciseId))
      .map((entry) => entry.id);

    setState((prev) => ({
      ...prev,
      exercises: prev.exercises.filter((ex) => !deleteExSet.has(ex.id)),
      entries: prev.entries.filter((entry) => !deleteExSet.has(entry.exerciseId)),
    }));
    if (detailExerciseId && deleteExSet.has(detailExerciseId)) {
      setDetailExerciseId(null);
    }

    void deleteExerciseDocs(user.uid, exerciseIdsToDelete, entryIdsToDelete).catch(() => {
      setSyncError('Error al eliminar el ejercicio en la nube.');
    });
  };

  const handleAddExerciseNote = (exerciseId: string, note: string) => {
    if (!user || !isAuthorized) return;
    const trimmed = note.trim();
    if (!trimmed) return;
    const target = state.exercises.find((ex) => ex.id === exerciseId);
    if (!target) return;
    const nextNotes = [...(target.notes ?? []), trimmed];

    setState((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex) =>
        ex.id === exerciseId ? { ...ex, notes: nextNotes } : ex
      ),
    }));

    void updateExerciseNotesDoc(user.uid, exerciseId, nextNotes).catch(() => {
      setSyncError('Error al guardar la nota del ejercicio.');
    });
  };

  const handleDeleteExerciseNote = (exerciseId: string, noteIndex: number) => {
    if (!user || !isAuthorized) return;
    const target = state.exercises.find((ex) => ex.id === exerciseId);
    if (!target) return;
    const filtered = (target.notes ?? []).filter((_, idx) => idx !== noteIndex);
    const nextNotes = filtered.length > 0 ? filtered : undefined;

    setState((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex) =>
        ex.id === exerciseId ? { ...ex, notes: nextNotes } : ex
      ),
    }));

    void updateExerciseNotesDoc(user.uid, exerciseId, nextNotes).catch(() => {
      setSyncError('Error al eliminar la nota del ejercicio.');
    });
  };

  const handleCreateSheet = () => {
    if (!user || !isAuthorized) return;
    const existingNames = new Set(state.sheets.map((s) => s.name.trim().toLowerCase()));
    let num = state.sheets.length + 1;
    let candidate = `Hoja ${num}`;
    while (existingNames.has(candidate.toLowerCase())) {
      num += 1;
      candidate = `Hoja ${num}`;
    }

    const newSheet: TrackerSheet = {
      id: `sheet-${Date.now().toString(36)}`,
      name: candidate,
      createdAt: new Date().toISOString(),
    };
    const nextOrderIndex = state.sheets.length;

    setState((prev) => ({
      ...prev,
      sheets: [...prev.sheets, newSheet],
    }));
    setActiveSheetId(newSheet.id);
    setDetailExerciseId(null);
    setSelectedExerciseId('');

    void createSheetDoc(user.uid, newSheet, nextOrderIndex).catch(() => {
      setSyncError('Error al crear la hoja en la nube.');
    });
  };

  const handleRenameSheet = (sheetId: string, name: string) => {
    if (!user || !isAuthorized) return;
    const trimmed = name.trim().slice(0, 60);
    if (!trimmed) return;

    setState((prev) => ({
      ...prev,
      sheets: prev.sheets.map((s) => (s.id === sheetId ? { ...s, name: trimmed } : s)),
    }));

    void renameSheetDoc(user.uid, sheetId, trimmed).catch(() => {
      setSyncError('Error al renombrar la hoja en la nube.');
    });
  };

  const handleDuplicateSheet = (sheetId: string) => {
    if (!user || !isAuthorized) return;
    const sourceSheet = state.sheets.find((s) => s.id === sheetId);
    if (!sourceSheet) return;

    const existingNames = new Set(state.sheets.map((s) => s.name.trim().toLowerCase()));
    let copyName = `${sourceSheet.name} (copia)`.slice(0, 60);
    let copyIdx = 2;
    while (existingNames.has(copyName.toLowerCase())) {
      const suffix = ` (copia ${copyIdx})`;
      copyName = `${sourceSheet.name.slice(0, Math.max(1, 60 - suffix.length))}${suffix}`;
      copyIdx += 1;
    }

    const nowIso = new Date().toISOString();
    const stamp = Date.now().toString(36);
    const newSheetId = `sheet-${stamp}`;
    const newSheet: TrackerSheet = {
      id: newSheetId,
      name: copyName,
      createdAt: nowIso,
    };

    const sourceExercises = state.exercises.filter(
      (ex) => (ex.sheetId ?? DEFAULT_SHEET_ID) === sheetId
    );
    const idMap = new Map<string, string>();
    sourceExercises.forEach((ex, idx) => {
      const prefix = ex.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 60) || 'ex';
      idMap.set(ex.id, `${prefix}-c${idx}-${stamp}`);
    });

    const clonedExercises: Exercise[] = sourceExercises.map((ex) => ({
      ...ex,
      id: idMap.get(ex.id)!,
      sheetId: newSheetId,
      parentExerciseId: ex.parentExerciseId
        ? idMap.get(ex.parentExerciseId)
        : undefined,
      createdAt: nowIso,
    }));

    const clonedEntries: WeeklyEntry[] = state.entries
      .filter((en) => idMap.has(en.exerciseId))
      .map((en) => {
        const nextExId = idMap.get(en.exerciseId)!;
        return {
          ...en,
          id: `${nextExId}__${en.weekId}`,
          exerciseId: nextExId,
          updatedAt: nowIso,
        };
      });

    const nextSheetOrderIndex = state.sheets.length;
    const nextExerciseOrderIndex = state.exercises.length;

    setState((prev) => ({
      ...prev,
      sheets: [...prev.sheets, newSheet],
      exercises: [...prev.exercises, ...clonedExercises],
      entries: [...prev.entries, ...clonedEntries],
    }));
    setActiveSheetId(newSheetId);
    setDetailExerciseId(null);
    setSelectedExerciseId(clonedExercises[0]?.id ?? '');

    void duplicateSheetDocs(
      user.uid,
      newSheet,
      nextSheetOrderIndex,
      clonedExercises,
      nextExerciseOrderIndex,
      clonedEntries
    ).catch(() => {
      setSyncError('Error al duplicar la hoja en la nube.');
    });
  };

  const handleDeleteSheet = (sheetId: string) => {
    if (!user || !isAuthorized) return;
    if (state.sheets.length <= 1) return;

    const remainingSheets = state.sheets.filter((s) => s.id !== sheetId);
    if (remainingSheets.length === 0) return;

    const exerciseIdsToDelete = state.exercises
      .filter((ex) => (ex.sheetId ?? DEFAULT_SHEET_ID) === sheetId)
      .map((ex) => ex.id);
    const deleteExSet = new Set(exerciseIdsToDelete);
    const entryIdsToDelete = state.entries
      .filter((en) => deleteExSet.has(en.exerciseId))
      .map((en) => en.id);

    setState((prev) => ({
      ...prev,
      sheets: prev.sheets.filter((s) => s.id !== sheetId),
      exercises: prev.exercises.filter((ex) => !deleteExSet.has(ex.id)),
      entries: prev.entries.filter((en) => !deleteExSet.has(en.exerciseId)),
    }));

    if (activeSheetId === sheetId) {
      setActiveSheetId(getLatestSheetId(remainingSheets));
    }
    if (detailExerciseId && deleteExSet.has(detailExerciseId)) {
      setDetailExerciseId(null);
    }

    void deleteSheetDocs(
      user.uid,
      sheetId,
      exerciseIdsToDelete,
      entryIdsToDelete
    ).catch(() => {
      setSyncError('Error al eliminar la hoja en la nube.');
    });
  };

  const handleReplaceState = (next: TrackerState) => {
    if (!user || !isAuthorized) return;
    const previous = state;
    const nextSheetId = getLatestSheetId(next.sheets);
    setState(next);
    setActiveSheetId(nextSheetId);
    const firstInSheet = next.exercises.find(
      (ex) => (ex.sheetId ?? DEFAULT_SHEET_ID) === nextSheetId
    );
    setSelectedExerciseId(firstInSheet?.id ?? '');
    setActiveWeekId(getDefaultActiveWeekId(next));

    void replaceTrackerStateDocs(user.uid, previous, next).catch(() => {
      setSyncError('Error al actualizar los datos en la nube.');
    });
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <div className="w-7 h-7 rounded-full border-2 border-slate-300 border-t-orange-600 animate-spin" />
          <p className="text-xs font-medium text-slate-500">Cargando LoadLog...</p>
        </div>
        <OfflineIndicator />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 shadow-sm space-y-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-[#B4436C]">
                LoadLog
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Registro privado de pesos semana a semana
              </p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4 text-orange-400" aria-hidden="true" />
            </div>
          </div>

          <p className="text-sm text-slate-600 leading-relaxed">
            Inicia sesión con tu cuenta de Google para acceder a tu tabla personal y mantener tus pesos sincronizados entre iPhone y Mac.
          </p>

          {authError && (
            <p role="alert" className="text-xs font-medium text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {authError}
            </p>
          )}

          <button
            type="button"
            disabled={isSigningIn}
            onClick={handleGoogleSignIn}
            className="w-full py-2.5 px-4 min-h-[44px] rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer flex items-center justify-center gap-2.5"
          >
            {isSigningIn ? (
              <>
                <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                <span>Conectando...</span>
              </>
            ) : (
              <span>Continuar con Google</span>
            )}
          </button>

          {authErrorCode === 'auth/popup-blocked' &&
            typeof window !== 'undefined' &&
            window.self === window.top && (
              <button
                type="button"
                disabled={isSigningIn}
                onClick={handleGoogleRedirectSignIn}
                className="w-full py-2 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60 transition-colors cursor-pointer"
              >
                Continuar sin ventana emergente
              </button>
            )}

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400">Acceso exclusivo</span>
            <PWAInstallButton />
          </div>
        </div>
        <OfflineIndicator />
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <h1 className="font-display text-lg font-semibold text-slate-900">
            Acceso restringido
          </h1>
          <p className="text-sm text-slate-600">
            Esta aplicación es de uso personal. La cuenta{' '}
            <span className="font-medium text-slate-900">{user.email}</span> no está autorizada. Cierra sesión y vuelve a entrar con tu cuenta autorizada.
          </p>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 min-h-[42px] rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 text-slate-500" aria-hidden="true" />
            <span>Cerrar sesión y cambiar de cuenta</span>
          </button>
        </div>
        <OfflineIndicator />
      </div>
    );
  }

  const detailExercise =
    detailExerciseId !== null
      ? state.exercises.find((ex) => ex.id === detailExerciseId) ?? null
      : null;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 pb-16 md:pb-0 overflow-x-clip">
      <TopBar
        activeSection={activeSection}
        onNavigate={handleNavigate}
        sheets={state.sheets}
        activeSheetId={activeSheetId}
        onSelectSheet={(sheetId) => {
          setActiveSheetId(sheetId);
          setDetailExerciseId(null);
        }}
        onCreateSheet={handleCreateSheet}
        onRenameSheet={handleRenameSheet}
        onDuplicateSheet={handleDuplicateSheet}
        onDeleteSheet={handleDeleteSheet}
        userEmail={user.email}
        onSignOut={handleSignOut}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-10">
        {syncError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700"
          >
            <span>{syncError}</span>
            <button
              type="button"
              onClick={() => setSyncError(null)}
              className="text-red-600 hover:text-red-800 underline cursor-pointer shrink-0"
            >
              Cerrar
            </button>
          </div>
        )}

        {!cloudReady ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 flex flex-col items-center justify-center gap-3">
            <div className="w-6 h-6 rounded-full border-2 border-slate-300 border-t-orange-600 animate-spin" />
            <p className="text-xs font-medium text-slate-500">Sincronizando tus entrenamientos...</p>
          </div>
        ) : (
          <>
            {activeSection === 'grid' &&
              (detailExercise ? (
                <ExerciseWeightsView
                  exercise={detailExercise}
                  allExercises={sheetExercises}
                  sheets={state.sheets}
                  activeSheetId={activeSheetId}
                  weeks={state.weeks}
                  entries={state.entries}
                  activeWeekId={activeWeekId}
                  onBack={() => setDetailExerciseId(null)}
                  onSelectExercise={(id) => {
                    setSelectedExerciseId(id);
                    setDetailExerciseId(id);
                  }}
                  onSwitchSheet={(sheetId) => {
                    setActiveSheetId(sheetId);
                    setDetailExerciseId(null);
                  }}
                  onClickWeek={(exerciseId, weekId) =>
                    setLogModal({ isOpen: true, exerciseId, weekId })
                  }
                  onAppendWeeks={() => handleAppendWeeks(1)}
                  onUpdateExercise={handleUpdateExercise}
                  onPasteExerciseToSheet={handlePasteExerciseToSheet}
                  onDeleteExercise={handleDeleteExercise}
                  onAddNote={handleAddExerciseNote}
                  onDeleteNote={handleDeleteExerciseNote}
                  onOpenAddAlternative={(parentEx) =>
                    setLogModal({
                      isOpen: true,
                      weekId: activeWeekId || state.weeks[0]?.id,
                      createExercise: true,
                      parentExerciseId: parentEx.id,
                    })
                  }
                  onPromoteAlternative={handlePromoteAlternative}
                  onDeleteAlternative={handleDeleteAlternative}
                />
              ) : (
                <WeeklyMatrix
                  exercises={sheetExercises}
                  weeks={state.weeks}
                  entries={state.entries}
                  categoryFilter={categoryFilter}
                  onChangeCategoryFilter={setCategoryFilter}
                  dayFilter={dayFilter}
                  onChangeDayFilter={setDayFilter}
                  selectedExerciseId={selectedExerciseId}
                  onSelectExercise={(id) => {
                    setSelectedExerciseId(id);
                    setDetailExerciseId(id);
                  }}
                  onOpenAddExercise={() =>
                    setLogModal({
                      isOpen: true,
                      weekId: activeWeekId || state.weeks[0]?.id,
                      createExercise: true,
                    })
                  }
                  expandedExerciseIds={expandedExerciseIds}
                  onToggleExpandExercise={handleToggleExpandExercise}
                  onOpenAddAlternative={(parentEx) =>
                    setLogModal({
                      isOpen: true,
                      weekId: activeWeekId || state.weeks[0]?.id,
                      createExercise: true,
                      parentExerciseId: parentEx.id,
                    })
                  }
                  onDeleteAlternative={handleDeleteAlternative}
                  onPromoteAlternative={handlePromoteAlternative}
                />
              ))}

            {activeSection === 'progress' && (
              <ProgressionChart
                exercises={sheetExercises}
                weeks={state.weeks}
                entries={state.entries}
                selectedExerciseId={selectedExerciseId}
                onSelectExercise={setSelectedExerciseId}
                onEditCell={(exerciseId, weekId) =>
                  setLogModal({ isOpen: true, exerciseId, weekId })
                }
              />
            )}

            {activeSection === 'backup' && (
              <BackupPanel
                state={state}
                onImportState={handleReplaceState}
                onResetStarter={() => handleReplaceState(createStarterState())}
                onClearAll={() => handleReplaceState(createEmptyState())}
              />
            )}
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>LoadLog · Week-by-week progressive overload tracker</span>
          <span>Synced privately with your account · Export CSV or JSON anytime</span>
        </div>
      </footer>

      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-white/95 backdrop-blur-sm border-t border-slate-200 grid grid-cols-3"
      >
        {(
          [
            { id: 'grid', label: 'Exercises', Icon: Dumbbell },
            { id: 'progress', label: 'Progress', Icon: BarChart3 },
            { id: 'backup', label: 'Backup', Icon: Database },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = activeSection === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleNavigate(id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                active ? 'text-orange-600' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      <OfflineIndicator />

      <LogWeightModal
        isOpen={logModal.isOpen}
        onClose={() => setLogModal({ isOpen: false })}
        exercises={sheetExercises}
        weeks={state.weeks}
        entries={state.entries}
        initialExerciseId={logModal.exerciseId}
        initialWeekId={logModal.weekId}
        initialCreateExercise={logModal.createExercise}
        initialParentExercise={
          logModal.parentExerciseId
            ? state.exercises.find((ex) => ex.id === logModal.parentExerciseId) ?? null
            : null
        }
        onSaveEntry={handleSaveEntry}
        onDeleteEntry={handleDeleteEntry}
        onQuickCreateExercise={handleAddExercise}
      />
    </div>
  );
}
