import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  CalendarDays,
  CalendarPlus,
  Check,
  ChevronRight,
  ClipboardPaste,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  EquipmentType,
  Exercise,
  ExerciseCategory,
  TrackerSheet,
  WEEKDAY_CODES,
  WeekdayCode,
  WeekColumn,
  WeeklyEntry,
} from '../types/tracker';
import { getCategoryTagStyle } from '../utils/categoryColors';
import { AlternativeIcon, ENTRY_ICON_MAP, NoteBubbleIcon } from '../utils/entryIcons';
import {
  formatDeltaKg,
  formatShortDate,
  formatWeightRangeValues,
  getMondayOfIsoWeek,
} from '../utils/weight';
import { ExerciseProgressionGraph } from './ExerciseProgressionGraph';

const CATEGORIES: ExerciseCategory[] = [
  'Chest',
  'Back',
  'Shoulders',
  'Legs',
  'Arms',
  'Core',
];
const EQUIPMENTS: EquipmentType[] = ['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Bodyweight'];

interface ExerciseWeightsViewProps {
  exercise: Exercise;
  allExercises: Exercise[];
  sheets: TrackerSheet[];
  activeSheetId: string;
  weeks: WeekColumn[];
  entries: WeeklyEntry[];
  activeWeekId: string;
  onBack: () => void;
  onSelectExercise: (exerciseId: string) => void;
  onSwitchSheet: (sheetId: string) => void;
  onClickWeek: (exerciseId: string, weekId: string) => void;
  onAppendWeeks: () => void;
  onUpdateExercise: (
    exerciseId: string,
    updates: { name: string; category: ExerciseCategory; equipment: EquipmentType }
  ) => void;
  onUpdateExerciseDay: (exerciseId: string, assignedDay: WeekdayCode | undefined) => void;
  onPasteExerciseToSheet: (
    exerciseId: string,
    targetSheetId: string
  ) => Promise<{ targetSheetName: string } | null>;
  onDeleteExercise: (exerciseId: string) => void;
  onAddNote: (exerciseId: string, note: string) => void;
  onDeleteNote: (exerciseId: string, noteIndex: number) => void;
  onOpenAddAlternative: (parentExercise: Exercise) => void;
  onPromoteAlternative: (alternativeId: string) => void;
  onDeleteAlternative: (alternativeId: string) => void;
}

export function ExerciseWeightsView({
  exercise,
  allExercises,
  sheets,
  activeSheetId,
  weeks,
  entries,
  activeWeekId,
  onBack,
  onSelectExercise,
  onSwitchSheet,
  onClickWeek,
  onAppendWeeks,
  onUpdateExercise,
  onUpdateExerciseDay,
  onPasteExerciseToSheet,
  onDeleteExercise,
  onAddNote,
  onDeleteNote,
  onOpenAddAlternative,
  onPromoteAlternative,
  onDeleteAlternative,
}: ExerciseWeightsViewProps) {
  const [noteInput, setNoteInput] = useState('');
  const [extraFutureWeeks, setExtraFutureWeeks] = useState(0);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);
  const [menuSubView, setMenuSubView] = useState<'day' | 'paste' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pasteFeedback, setPasteFeedback] = useState<{
    sheetId: string;
    sheetName: string;
  } | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(exercise.name);
  const [editCategory, setEditCategory] = useState<ExerciseCategory>(exercise.category);
  const [editEquipment, setEditEquipment] = useState<EquipmentType>(exercise.equipment);

  const menuOpen = menuPos !== null;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    setNoteInput('');
    setExtraFutureWeeks(0);
    setMenuPos(null);
    setMenuSubView(null);
    setConfirmDelete(false);
    setPasteFeedback(null);
    setIsEditing(false);
    setEditName(exercise.name);
    setEditCategory(exercise.category);
    setEditEquipment(exercise.equipment);
  }, [exercise.id]);

  useEffect(() => {
    if (!isEditing) {
      setEditName(exercise.name);
      setEditCategory(exercise.category);
      setEditEquipment(exercise.equipment);
    }
  }, [exercise.name, exercise.category, exercise.equipment, isEditing]);

  useEffect(() => {
    if (!menuOpen) return;
    const closeMenu = () => {
      setMenuPos(null);
      setMenuSubView(null);
      setConfirmDelete(false);
    };
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        !target?.closest('[data-exercise-menu-root]') &&
        !target?.closest('[data-exercise-menu-dropdown]')
      ) {
        closeMenu();
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeMenu();
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKey);
    window.addEventListener('resize', closeMenu);
    window.addEventListener('scroll', closeMenu);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('resize', closeMenu);
      window.removeEventListener('scroll', closeMenu);
    };
  }, [menuOpen]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !menuOpen && !isEditing) {
        const activeTag = document.activeElement?.tagName;
        if (activeTag !== 'INPUT' && activeTag !== 'TEXTAREA' && activeTag !== 'SELECT') {
          onBack();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onBack, menuOpen, isEditing]);

  const parentExercise = exercise.parentExerciseId
    ? allExercises.find((ex) => ex.id === exercise.parentExerciseId) ?? null
    : null;
  const familyRoot = parentExercise ?? exercise;
  const familyAlternatives = useMemo(
    () => allExercises.filter((ex) => ex.parentExerciseId === familyRoot.id),
    [allExercises, familyRoot.id]
  );

  const entryByWeek = useMemo(() => {
    const map = new Map<string, WeeklyEntry>();
    for (const entry of entries) {
      if (entry.exerciseId === exercise.id) {
        map.set(entry.weekId, entry);
      }
    }
    return map;
  }, [entries, exercise.id]);

  const { visibleWeeksDescending, hasHiddenWeeks } = useMemo(() => {
    const currentMonday = getMondayOfIsoWeek(new Date());

    let currentWeekIdx = -1;
    weeks.forEach((wk, idx) => {
      if (wk.startDate <= currentMonday) {
        currentWeekIdx = idx;
      }
    });
    if (currentWeekIdx < 0 && weeks.length > 0) {
      currentWeekIdx = 0;
    }

    let lastLoggedIdx = -1;
    weeks.forEach((wk, idx) => {
      if (entryByWeek.has(wk.id)) {
        lastLoggedIdx = idx;
      }
    });

    const baseCutoffIdx = Math.max(currentWeekIdx, lastLoggedIdx, 0);
    const cutoffIdx = Math.min(weeks.length - 1, baseCutoffIdx + extraFutureWeeks);
    const sliced = weeks.slice(0, cutoffIdx + 1);

    return {
      visibleWeeksDescending: [...sliced]
        .map((wk, idx) => ({ week: wk, chronologicalIndex: idx }))
        .reverse(),
      hasHiddenWeeks: cutoffIdx < weeks.length - 1,
    };
  }, [weeks, entryByWeek, extraFutureWeeks]);

  const getMaxDeltaFromPriorWeek = (
    chronologicalIndex: number,
    maxWeightKg: number
  ): number | null => {
    for (let i = chronologicalIndex - 1; i >= 0; i--) {
      const prior = entryByWeek.get(weeks[i].id);
      if (prior) {
        return maxWeightKg - prior.maxWeightKg;
      }
    }
    return null;
  };

  const catStyle = getCategoryTagStyle(exercise.category);
  const notes = exercise.notes ?? [];

  const handleSubmitNote = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = noteInput.trim();
    if (!trimmed) return;
    onAddNote(exercise.id, trimmed);
    setNoteInput('');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = editName.trim();
    if (!trimmed) return;
    onUpdateExercise(exercise.id, {
      name: trimmed,
      category: editCategory,
      equipment: editEquipment,
    });
    setIsEditing(false);
  };

  const handleAddWeekClick = () => {
    if (!hasHiddenWeeks) {
      onAppendWeeks();
    }
    setExtraFutureWeeks((prev) => prev + 1);
  };

  return (
    <section
      id="grid"
      aria-labelledby="exercise-weights-heading"
      className="space-y-4 animate-slide-from-right"
    >
      <div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-slate-600 hover:text-slate-900 min-h-[36px] px-2 -ml-2 rounded-lg hover:bg-slate-200/60 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Ejercicios</span>
        </button>
      </div>

      <div
        className={`relative rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-xs space-y-4 sm:space-y-5 ${catStyle.bgClass} ${catStyle.borderClass}`}
      >
        <div className={catStyle.textClass}>
          {isEditing ? (
            <form onSubmit={handleSaveEdit} className="space-y-3">
              <div>
                <label htmlFor="edit-ex-name" className={`block text-[11px] font-medium mb-1 ${catStyle.mutedTextClass}`}>
                  Nombre del ejercicio
                </label>
                <input
                  id="edit-ex-name"
                  type="text"
                  maxLength={120}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  autoFocus
                  className={`w-full px-3 py-2 min-h-[40px] rounded-xl text-sm font-semibold border focus:outline-none ${catStyle.fieldBgClass} ${catStyle.fieldTextClass} ${catStyle.fieldBorderClass}`}
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="edit-ex-category" className={`block text-[11px] font-medium mb-1 ${catStyle.mutedTextClass}`}>
                    Categoría
                  </label>
                  <select
                    id="edit-ex-category"
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as ExerciseCategory)}
                    className={`w-full px-3 py-2 min-h-[40px] rounded-xl text-xs sm:text-sm border focus:outline-none ${catStyle.fieldBgClass} ${catStyle.fieldTextClass} ${catStyle.fieldBorderClass}`}
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat} className="bg-white text-slate-900">
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="edit-ex-equipment" className={`block text-[11px] font-medium mb-1 ${catStyle.mutedTextClass}`}>
                    Forma
                  </label>
                  <select
                    id="edit-ex-equipment"
                    value={editEquipment}
                    onChange={(e) => setEditEquipment(e.target.value as EquipmentType)}
                    className={`w-full px-3 py-2 min-h-[40px] rounded-xl text-xs sm:text-sm border focus:outline-none ${catStyle.fieldBgClass} ${catStyle.fieldTextClass} ${catStyle.fieldBorderClass}`}
                  >
                    {EQUIPMENTS.map((eq) => (
                      <option key={eq} value={eq} className="bg-white text-slate-900">
                        {eq}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditing(false);
                    setEditName(exercise.name);
                    setEditCategory(exercise.category);
                    setEditEquipment(exercise.equipment);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] rounded-lg bg-white/90 text-slate-800 text-xs font-medium hover:bg-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Cancelar</span>
                </button>
                <button
                  type="submit"
                  disabled={!editName.trim()}
                  className={`inline-flex items-center gap-1 px-3.5 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold disabled:opacity-40 cursor-pointer ${catStyle.primaryActionClass}`}
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Guardar</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <h1
                    id="exercise-weights-heading"
                    className={`font-display text-xl sm:text-2xl font-bold tracking-tight truncate ${catStyle.textClass}`}
                  >
                    {exercise.name}
                  </h1>

                  <div className="relative shrink-0" data-exercise-menu-root>
                    <button
                      type="button"
                      onClick={(e) => {
                        setConfirmDelete(false);
                        setMenuSubView(null);
                        if (menuOpen) {
                          setMenuPos(null);
                          return;
                        }
                        const rect = e.currentTarget.getBoundingClientRect();
                        const menuWidth = 244;
                        const left = Math.min(
                          Math.max(12, rect.left),
                          window.innerWidth - menuWidth - 12
                        );
                        setMenuPos({
                          top: rect.bottom + 6,
                          left,
                        });
                      }}
                      aria-haspopup="menu"
                      aria-expanded={menuOpen}
                      aria-label={`Opciones de ${exercise.name}`}
                      title={`Opciones de ${exercise.name}`}
                      className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${catStyle.mutedTextClass} ${catStyle.buttonHoverClass}`}
                    >
                      <MoreVertical className="w-4 h-4" aria-hidden="true" />
                    </button>

                    {menuOpen && menuPos && (
                      <div
                        data-exercise-menu-dropdown
                        role="menu"
                        aria-label={`Acciones para ${exercise.name}`}
                        style={{ top: menuPos.top, left: menuPos.left }}
                        className="fixed w-[244px] bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-50 text-slate-800"
                      >
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setMenuPos(null);
                            setMenuSubView(null);
                            setConfirmDelete(false);
                            setIsEditing(true);
                          }}
                          className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                          <span>Editar ejercicio</span>
                        </button>

                        <div>
                          <button
                            type="button"
                            role="menuitem"
                            aria-expanded={menuSubView === 'day'}
                            onClick={() => {
                              setConfirmDelete(false);
                              setMenuSubView((prev) => (prev === 'day' ? null : 'day'));
                            }}
                            className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <span className="flex items-center gap-2">
                              <CalendarDays
                                className="w-3.5 h-3.5 text-slate-500 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Asignar día</span>
                            </span>
                            {exercise.assignedDay && (
                              <span className="font-mono text-[11px] font-bold text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded">
                                {exercise.assignedDay}
                              </span>
                            )}
                          </button>

                          {menuSubView === 'day' && (
                            <div
                              role="group"
                              aria-label="Seleccionar día"
                              className="px-2.5 py-2 mx-2 mb-1 rounded-lg bg-slate-50 border border-slate-200/80 grid grid-cols-7 gap-1"
                            >
                              {WEEKDAY_CODES.map((dayCode) => {
                                const isAssigned = exercise.assignedDay === dayCode;
                                return (
                                  <button
                                    key={dayCode}
                                    type="button"
                                    aria-pressed={isAssigned}
                                    onClick={() => {
                                      onUpdateExerciseDay(
                                        exercise.id,
                                        isAssigned ? undefined : dayCode
                                      );
                                      setMenuPos(null);
                                      setMenuSubView(null);
                                    }}
                                    className={`h-7 rounded-md text-[11px] font-bold transition-colors cursor-pointer flex items-center justify-center ${
                                      isAssigned
                                        ? 'bg-slate-900 text-white'
                                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                                    }`}
                                  >
                                    {dayCode}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        <div>
                          <button
                            type="button"
                            role="menuitem"
                            aria-expanded={menuSubView === 'paste'}
                            onClick={() => {
                              setConfirmDelete(false);
                              setMenuSubView((prev) => (prev === 'paste' ? null : 'paste'));
                            }}
                            className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                          >
                            <ClipboardPaste
                              className="w-3.5 h-3.5 text-slate-500 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Pegar en nueva hoja</span>
                          </button>

                          {menuSubView === 'paste' && (
                            <div className="mx-2 mb-1 rounded-lg bg-slate-50 border border-slate-200/80 py-1 max-h-44 overflow-y-auto">
                              {sheets.filter((s) => s.id !== activeSheetId).length === 0 ? (
                                <p className="px-2.5 py-1.5 text-[11px] text-slate-500 leading-snug">
                                  No hay otras hojas creadas todavía.
                                </p>
                              ) : (
                                sheets
                                  .filter((s) => s.id !== activeSheetId)
                                  .map((targetSheet) => (
                                    <button
                                      key={targetSheet.id}
                                      type="button"
                                      onClick={async () => {
                                        setMenuPos(null);
                                        setMenuSubView(null);
                                        const result = await onPasteExerciseToSheet(
                                          exercise.id,
                                          targetSheet.id
                                        );
                                        if (result) {
                                          setPasteFeedback({
                                            sheetId: targetSheet.id,
                                            sheetName: result.targetSheetName,
                                          });
                                        }
                                      }}
                                      className="w-full px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-white hover:text-slate-900 truncate cursor-pointer flex items-center justify-between gap-2"
                                    >
                                      <span className="truncate">{targetSheet.name}</span>
                                      <ChevronRight
                                        className="w-3.5 h-3.5 text-slate-400 shrink-0"
                                        aria-hidden="true"
                                      />
                                    </button>
                                  ))
                              )}
                            </div>
                          )}
                        </div>

                        {exercise.parentExerciseId && (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setMenuPos(null);
                              setMenuSubView(null);
                              onPromoteAlternative(exercise.id);
                            }}
                            className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                          >
                            <ArrowUpDown
                              className="w-3.5 h-3.5 text-slate-500 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Hacer principal</span>
                          </button>
                        )}

                        <div className="my-1 border-t border-slate-100" />

                        {!confirmDelete ? (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setMenuSubView(null);
                              setConfirmDelete(true);
                            }}
                            className="w-full px-3 py-2 text-left text-xs font-medium text-red-600 hover:bg-red-50 flex items-center gap-2 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Eliminar de esta hoja</span>
                          </button>
                        ) : (
                          <div className="px-3 py-2 space-y-2 bg-red-50/70">
                            <p className="text-[11px] font-medium text-red-800 leading-snug">
                              ¿Eliminar &ldquo;{exercise.name}&rdquo; de esta hoja?
                            </p>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setMenuPos(null);
                                  setMenuSubView(null);
                                  setConfirmDelete(false);
                                  if (exercise.parentExerciseId) {
                                    onDeleteAlternative(exercise.id);
                                    onBack();
                                  } else {
                                    onDeleteExercise(exercise.id);
                                  }
                                }}
                                className="flex-1 px-2.5 py-1.5 rounded-md bg-red-600 text-white text-[11px] font-semibold hover:bg-red-700 cursor-pointer"
                              >
                                Eliminar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDelete(false)}
                                className="px-2.5 py-1.5 rounded-md border border-slate-200 bg-white text-slate-700 text-[11px] font-medium hover:bg-slate-50 cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <p className={`text-xs sm:text-sm mt-0.5 flex flex-wrap items-center gap-1.5 ${catStyle.mutedTextClass}`}>
                  <span>{exercise.equipment}</span>
                  {parentExercise && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Alternativa de {parentExercise.name}</span>
                    </>
                  )}
                </p>
              </div>

              {exercise.assignedDay && (
                <span
                  aria-label={`Día asignado: ${exercise.assignedDay}`}
                  className={`shrink-0 inline-flex items-center justify-center min-w-[26px] h-[26px] px-1.5 rounded-lg text-xs font-bold leading-none ${catStyle.tabBarBgClass} ${catStyle.textClass}`}
                >
                  {exercise.assignedDay}
                </span>
              )}
            </div>
          )}

          {pasteFeedback && (
            <div
              role="status"
              className={`mt-3 px-3 py-2 rounded-xl border flex items-center justify-between gap-3 text-xs ${catStyle.fieldBgClass} ${catStyle.fieldBorderClass} ${catStyle.textClass}`}
            >
              <span className="truncate">
                Pegado en <strong className="font-semibold">{pasteFeedback.sheetName}</strong>
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onSwitchSheet(pasteFeedback.sheetId)}
                  className="underline font-semibold cursor-pointer"
                >
                  Ir a hoja
                </button>
                <button
                  type="button"
                  onClick={() => setPasteFeedback(null)}
                  aria-label="Cerrar aviso"
                  className={`p-0.5 rounded cursor-pointer ${catStyle.mutedTextClass} ${catStyle.buttonHoverClass}`}
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>

        {(familyAlternatives.length > 0 || !exercise.parentExerciseId) && (
          <div className="flex flex-wrap items-center gap-2">
            {familyAlternatives.length > 0 && (
              <div
                className={`inline-flex items-center gap-1 p-1 rounded-lg overflow-x-auto max-w-full ${catStyle.tabBarBgClass}`}
                role="tablist"
                aria-label="Variantes del ejercicio"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={exercise.id === familyRoot.id}
                  onClick={() => onSelectExercise(familyRoot.id)}
                  className={`px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    exercise.id === familyRoot.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : catStyle.tabInactiveClass
                  }`}
                >
                  {familyRoot.name}
                </button>
                {familyAlternatives.map((alt) => {
                  const isSelected = exercise.id === alt.id;
                  return (
                    <button
                      key={alt.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => onSelectExercise(alt.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        isSelected
                          ? 'bg-white text-slate-900 shadow-xs'
                          : catStyle.tabInactiveClass
                      }`}
                    >
                      <AlternativeIcon className="w-3 h-3 opacity-80" />
                      <span>{alt.name}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {!exercise.parentExerciseId && (
              <button
                type="button"
                onClick={() => onOpenAddAlternative(familyRoot)}
                className={`inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${catStyle.altBtnClass}`}
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>ALT</span>
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
          <div className={`lg:col-span-7 border rounded-xl overflow-hidden ${catStyle.sectionBgClass} ${catStyle.innerBorderClass} ${catStyle.textClass}`}>
            <div className={`px-4 sm:px-5 py-2.5 border-b flex items-center justify-end ${catStyle.sectionHeaderBgClass} ${catStyle.dividerClass}`}>
              <button
                type="button"
                onClick={handleAddWeekClick}
                aria-label="Sumar semana"
                title="Sumar semana"
                className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg transition-colors cursor-pointer ${catStyle.mutedTextClass} ${catStyle.buttonHoverClass}`}
              >
                <CalendarPlus className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {visibleWeeksDescending.length === 0 ? (
              <div className={`p-8 text-center text-sm ${catStyle.mutedTextClass}`}>
                No hay semanas disponibles todavía.
              </div>
            ) : (
              <div className={`divide-y ${catStyle.sectionDividerClass}`}>
                {visibleWeeksDescending.map(({ week: wk, chronologicalIndex }) => {
                  const entry = entryByWeek.get(wk.id);
                  const isActive = wk.id === activeWeekId;
                  const deltaMaxKg = entry
                    ? getMaxDeltaFromPriorWeek(chronologicalIndex, entry.maxWeightKg)
                    : null;

                  return (
                    <button
                      key={wk.id}
                      type="button"
                      onClick={() => onClickWeek(exercise.id, wk.id)}
                      className={`w-full px-4 sm:px-5 py-3.5 min-h-[60px] flex items-center justify-between gap-4 text-left transition-colors cursor-pointer group focus-visible:outline-2 focus-visible:outline-white/70 ${
                        isActive ? catStyle.sectionRowActiveClass : catStyle.sectionRowHoverClass
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className={`font-mono text-sm font-semibold ${catStyle.textClass}`}>
                            {formatShortDate(wk.startDate)}
                          </span>
                          {isActive && (
                            <span className={`text-[11px] font-semibold ${catStyle.sectionAccentTextClass}`}>
                              Actual
                            </span>
                          )}
                        </div>

                        {entry?.notes && entry.notes.trim().length > 0 && (
                          <div className={`mt-1 flex items-center gap-1.5 text-xs min-w-0 ${catStyle.mutedTextClass}`}>
                            <NoteBubbleIcon className={`w-3 h-3 shrink-0 ${catStyle.subduedTextClass}`} />
                            <span className="truncate">{entry.notes}</span>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        {entry ? (
                          <div className="text-right">
                            <div className="flex items-center justify-end gap-1 whitespace-nowrap">
                              {entry.minIcons && entry.minIcons.length > 0 && (
                                <span className="inline-flex items-center gap-0.5 shrink-0">
                                  {entry.minIcons.map((iconId) => {
                                    const opt = ENTRY_ICON_MAP.get(iconId);
                                    if (!opt) return null;
                                    const IconComp = opt.Icon;
                                    return (
                                      <span
                                        key={iconId}
                                        title={`Mín: ${opt.label}`}
                                        aria-label={`Mín: ${opt.label}`}
                                      >
                                        <IconComp
                                          className={`w-3.5 h-3.5 ${
                                            catStyle.isDark ? opt.darkColorClass : opt.colorClass
                                          }`}
                                          aria-hidden="true"
                                        />
                                      </span>
                                    );
                                  })}
                                </span>
                              )}

                              <span className={`font-mono tabular-nums text-sm sm:text-[15px] font-semibold leading-none ${catStyle.textClass}`}>
                                {formatWeightRangeValues(entry.minWeightKg, entry.maxWeightKg)}
                              </span>
                              <span className={`text-xs leading-none ${catStyle.mutedTextClass}`}>kg</span>

                              {entry.icons && entry.icons.length > 0 && (
                                <span className="inline-flex items-center gap-0.5 shrink-0">
                                  {entry.icons.map((iconId) => {
                                    const opt = ENTRY_ICON_MAP.get(iconId);
                                    if (!opt) return null;
                                    const IconComp = opt.Icon;
                                    return (
                                      <span key={iconId} title={opt.label} aria-label={opt.label}>
                                        <IconComp
                                          className={`w-3.5 h-3.5 ${
                                            catStyle.isDark ? opt.darkColorClass : opt.colorClass
                                          }`}
                                          aria-hidden="true"
                                        />
                                      </span>
                                    );
                                  })}
                                </span>
                              )}
                            </div>

                            <div className="mt-1 text-[11px] font-mono tabular-nums">
                              {deltaMaxKg === null ? (
                                <span className={catStyle.subduedTextClass}>Base</span>
                              ) : (
                                <span
                                  className={`font-medium ${
                                    deltaMaxKg > 0.01
                                      ? catStyle.sectionPositiveTextClass
                                      : deltaMaxKg < -0.01
                                      ? catStyle.sectionNegativeTextClass
                                      : catStyle.mutedTextClass
                                  }`}
                                >
                                  {deltaMaxKg > 0.01 || deltaMaxKg < -0.01
                                    ? `${formatDeltaKg(deltaMaxKg)} max`
                                    : 'Same max'}
                                </span>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="text-right">
                            <span className={`text-xs font-medium transition-colors ${catStyle.subduedTextClass}`}>
                              + Cargar
                            </span>
                          </div>
                        )}

                        <ChevronRight
                          className={`w-4 h-4 transition-colors shrink-0 ${catStyle.subduedTextClass}`}
                          aria-hidden="true"
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className={`lg:col-span-5 space-y-4 sm:space-y-5 ${catStyle.textClass}`}>
            <div className={`border rounded-xl p-4 sm:p-5 space-y-3 ${catStyle.sectionBgClass} ${catStyle.innerBorderClass}`}>
              <h2 className={`text-xs font-semibold ${catStyle.mutedTextClass}`}>
                Notas del ejercicio
              </h2>

              <form onSubmit={handleSubmitNote} className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={180}
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Escribe una nota y presiona Enter..."
                  aria-label="Agregar nota al ejercicio"
                  className={`flex-1 min-w-0 min-h-[42px] px-3 py-2 text-sm border rounded-lg focus:outline-none ${catStyle.fieldBgClass} ${catStyle.fieldTextClass} ${catStyle.fieldBorderClass}`}
                />
                <button
                  type="submit"
                  disabled={!noteInput.trim()}
                  className={`inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-lg text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0 ${catStyle.primaryActionClass}`}
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add</span>
                </button>
              </form>

              {notes.length === 0 ? (
                <p className={`text-xs ${catStyle.subduedTextClass}`}>
                  Sin notas para este ejercicio todavía.
                </p>
              ) : (
                <ul className="space-y-2">
                  {notes.map((note, idx) => (
                    <li
                      key={`${idx}-${note}`}
                      className={`flex items-start justify-between gap-3 px-3 py-2.5 border rounded-lg ${catStyle.fieldBgClass} ${catStyle.fieldBorderClass}`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <NoteBubbleIcon className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${catStyle.subduedTextClass}`} />
                        <span className={`text-sm break-words ${catStyle.textClass}`}>{note}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteNote(exercise.id, idx)}
                        aria-label={`Eliminar nota: ${note}`}
                        className={`p-1.5 rounded-md transition-colors cursor-pointer shrink-0 ${catStyle.mutedTextClass} ${catStyle.buttonHoverClass}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className={`border rounded-xl p-4 sm:p-5 space-y-3 ${catStyle.sectionBgClass} ${catStyle.innerBorderClass}`}>
              <h2 className={`text-xs font-semibold ${catStyle.mutedTextClass}`}>
                Progresión
              </h2>
              <ExerciseProgressionGraph
                exercise={exercise}
                weeks={weeks}
                entries={entries}
                compact
                statsMode="modal"
                surfaceTone={catStyle.isDark ? 'dark' : 'light'}
                onClickWeek={(weekId) => onClickWeek(exercise.id, weekId)}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
