import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Check,
  ChevronRight,
  Copy,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  Exercise,
  ExerciseCategory,
  TrackerSheet,
  WeekColumn,
  WeeklyEntry,
} from '../types/tracker';
import { CategoryTagStyle, getCategoryTagStyle } from '../utils/categoryColors';
import { AlternativeIcon, ENTRY_ICON_MAP, NoteBubbleIcon } from '../utils/entryIcons';
import { triggerWheelTick, unlockWheelFeedback } from '../utils/haptics';
import { formatShortDate, formatWeightRangeValues } from '../utils/weight';

interface WeeklyMatrixProps {
  sheets: TrackerSheet[];
  activeSheetId: string;
  onSelectSheet: (sheetId: string) => void;
  onCreateSheet: () => void;
  onRenameSheet: (sheetId: string, name: string) => void;
  onDuplicateSheet: (sheetId: string) => void;
  onDeleteSheet: (sheetId: string) => void;
  exercises: Exercise[];
  weeks: WeekColumn[];
  entries: WeeklyEntry[];
  categoryFilter: ExerciseCategory | 'All';
  onChangeCategoryFilter: (category: ExerciseCategory | 'All') => void;
  selectedExerciseId: string;
  onSelectExercise: (exerciseId: string) => void;
  onOpenAddExercise: () => void;
  expandedExerciseIds: string[];
  onToggleExpandExercise: (exerciseId: string) => void;
  onOpenAddAlternative: (parentExercise: Exercise) => void;
  onDeleteAlternative: (alternativeId: string) => void;
  onPromoteAlternative: (alternativeId: string) => void;
}

const CATEGORY_FILTERS: Array<ExerciseCategory | 'All'> = [
  'All',
  'Chest',
  'Back',
  'Shoulders',
  'Legs',
  'Arms',
  'Core',
];

export function WeeklyMatrix({
  sheets,
  activeSheetId,
  onSelectSheet,
  onCreateSheet,
  onRenameSheet,
  onDuplicateSheet,
  onDeleteSheet,
  exercises,
  weeks,
  entries,
  categoryFilter,
  onChangeCategoryFilter,
  selectedExerciseId,
  onSelectExercise,
  onOpenAddExercise,
  expandedExerciseIds,
  onToggleExpandExercise,
  onOpenAddAlternative,
  onDeleteAlternative,
  onPromoteAlternative,
}: WeeklyMatrixProps) {
  const [openAltMenuId, setOpenAltMenuId] = useState<string | null>(null);
  const [sheetMenu, setSheetMenu] = useState<{
    sheetId: string;
    top: number;
    left: number;
  } | null>(null);
  const [confirmDeleteSheet, setConfirmDeleteSheet] = useState(false);
  const [renamingSheetId, setRenamingSheetId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [isWheelScrollable, setIsWheelScrollable] = useState(false);

  const wheelContainerRef = useRef<HTMLDivElement | null>(null);
  const wheelItemRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const activeCenterIdRef = useRef<string | null>(null);
  const userInteractingRef = useRef(false);
  const wheelRafRef = useRef<number | null>(null);

  const menuSheet = sheetMenu
    ? sheets.find((s) => s.id === sheetMenu.sheetId) ?? null
    : null;

  useEffect(() => {
    if (!openAltMenuId) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('[data-alt-menu-root]')) {
        setOpenAltMenuId(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenAltMenuId(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openAltMenuId]);

  useEffect(() => {
    if (!sheetMenu) return;
    const closeMenu = () => {
      setSheetMenu(null);
      setConfirmDeleteSheet(false);
    };
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('[data-sheet-menu-root]') && !target?.closest('[data-sheet-menu-dropdown]')) {
        closeMenu();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeMenu();
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', closeMenu);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', closeMenu);
    };
  }, [sheetMenu]);

  const startRename = (sheet: TrackerSheet) => {
    setSheetMenu(null);
    setConfirmDeleteSheet(false);
    setRenamingSheetId(sheet.id);
    setRenameDraft(sheet.name);
  };

  const cancelRename = () => {
    setRenamingSheetId(null);
    setRenameDraft('');
  };

  const commitRename = () => {
    if (!renamingSheetId) return;
    const trimmed = renameDraft.trim().slice(0, 60);
    if (trimmed) {
      onRenameSheet(renamingSheetId, trimmed);
    }
    setRenamingSheetId(null);
    setRenameDraft('');
  };

  const entryMap = useMemo(() => {
    const map = new Map<string, WeeklyEntry>();
    for (const entry of entries) {
      map.set(`${entry.exerciseId}__${entry.weekId}`, entry);
    }
    return map;
  }, [entries]);

  const getLatestLoggedForExercise = (
    exerciseId: string
  ): { week: WeekColumn; entry: WeeklyEntry } | null => {
    for (let i = weeks.length - 1; i >= 0; i--) {
      const wk = weeks[i];
      const entry = entryMap.get(`${exerciseId}__${wk.id}`);
      if (entry) {
        return { week: wk, entry };
      }
    }
    return null;
  };

  const alternativesByParent = new Map<string, Exercise[]>();
  const topLevelExercises: Exercise[] = [];

  for (const ex of exercises) {
    if (ex.parentExerciseId) {
      const list = alternativesByParent.get(ex.parentExerciseId) ?? [];
      list.push(ex);
      alternativesByParent.set(ex.parentExerciseId, list);
    } else {
      topLevelExercises.push(ex);
    }
  }

  const expandedSet = new Set(expandedExerciseIds);

  const matchesExerciseFilter = (ex: Exercise) =>
    categoryFilter === 'All' || ex.category === categoryFilter;

  const filteredExercises = topLevelExercises.filter((ex) => {
    if (matchesExerciseFilter(ex)) return true;
    const alts = alternativesByParent.get(ex.id) ?? [];
    return alts.some(matchesExerciseFilter);
  });

  const filteredExerciseIdsKey = filteredExercises.map((ex) => ex.id).join('|');

  const updateWheelLayout = useCallback(() => {
    const container = wheelContainerRef.current;
    if (!container) return;

    const isMobile = window.innerWidth < 768;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!isMobile) {
      wheelItemRefs.current.forEach((el) => {
        el.style.transform = '';
        el.style.opacity = '';
        el.style.transformOrigin = '';
      });
      setIsWheelScrollable((prev) => (prev ? false : prev));
      activeCenterIdRef.current = null;
      return;
    }

    const scrollable = container.scrollHeight > container.clientHeight + 6;
    setIsWheelScrollable((prev) => (prev === scrollable ? prev : scrollable));

    if (!scrollable || reducedMotion) {
      wheelItemRefs.current.forEach((el) => {
        el.style.transform = '';
        el.style.opacity = '';
        el.style.transformOrigin = '';
      });
      return;
    }

    const containerRect = container.getBoundingClientRect();
    const centerY = containerRect.top + containerRect.height / 2;
    const halfH = Math.max(containerRect.height / 2, 1);

    let closestId: string | null = null;
    let closestDist = Infinity;

    const wheelIds = ['__new__', ...filteredExercises.map((ex) => ex.id)];

    for (const itemId of wheelIds) {
      const el = wheelItemRefs.current.get(itemId);
      if (!el) continue;

      const rect = el.getBoundingClientRect();
      const elCenter = rect.top + rect.height / 2;
      const norm = Math.max(-1.25, Math.min(1.25, (elCenter - centerY) / halfH));
      const absNorm = Math.abs(norm);

      if (absNorm < closestDist) {
        closestDist = absNorm;
        closestId = itemId;
      }

      const rotateX = (-norm * 24).toFixed(2);
      const scale = (1 - Math.pow(absNorm, 1.6) * 0.14).toFixed(4);
      const translateY = (-norm * Math.pow(absNorm, 1.5) * 8).toFixed(2);
      const opacity = Math.max(0.2, 1 - Math.pow(absNorm, 2.2) * 0.8).toFixed(3);

      el.style.transform = `perspective(900px) translateY(${translateY}px) rotateX(${rotateX}deg) scale(${scale})`;
      el.style.opacity = opacity;
      el.style.transformOrigin = 'center center';
    }

    if (closestId !== null) {
      if (
        userInteractingRef.current &&
        activeCenterIdRef.current !== null &&
        activeCenterIdRef.current !== closestId
      ) {
        triggerWheelTick();
      }
      activeCenterIdRef.current = closestId;
    }
  }, [filteredExercises]);

  const scheduleWheelUpdate = useCallback(() => {
    if (wheelRafRef.current !== null) {
      cancelAnimationFrame(wheelRafRef.current);
    }
    wheelRafRef.current = requestAnimationFrame(() => {
      wheelRafRef.current = null;
      updateWheelLayout();
    });
  }, [updateWheelLayout]);

  useEffect(() => {
    if (wheelContainerRef.current) {
      wheelContainerRef.current.scrollTop = 0;
    }
    activeCenterIdRef.current = null;
    userInteractingRef.current = false;
  }, [categoryFilter, activeSheetId]);

  useEffect(() => {
    scheduleWheelUpdate();
    window.addEventListener('resize', scheduleWheelUpdate);
    return () => {
      window.removeEventListener('resize', scheduleWheelUpdate);
      if (wheelRafRef.current !== null) {
        cancelAnimationFrame(wheelRafRef.current);
        wheelRafRef.current = null;
      }
    };
  }, [scheduleWheelUpdate, filteredExerciseIdsKey, expandedExerciseIds.length]);

  const renderWeightSummary = (exerciseId: string, catStyle: CategoryTagStyle) => {
    const latest = getLatestLoggedForExercise(exerciseId);
    if (!latest) {
      return (
        <span className={`text-xs font-medium whitespace-nowrap ${catStyle.subduedTextClass}`}>
          Ver pesos
        </span>
      );
    }

    const { week, entry } = latest;
    return (
      <div className="text-right">
        <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
          {entry.minIcons && entry.minIcons.length > 0 && (
            <span className="inline-flex items-center gap-0.5 shrink-0">
              {entry.minIcons.map((iconId) => {
                const opt = ENTRY_ICON_MAP.get(iconId);
                if (!opt) return null;
                const IconComp = opt.Icon;
                return (
                  <span key={iconId} title={`Mín: ${opt.label}`} aria-label={`Mín: ${opt.label}`}>
                    <IconComp
                      className={`w-3 h-3 md:w-3.5 md:h-3.5 ${
                        catStyle.isDark ? opt.darkColorClass : opt.colorClass
                      }`}
                      aria-hidden="true"
                    />
                  </span>
                );
              })}
            </span>
          )}

          <span
            className={`font-mono tabular-nums text-xs sm:text-sm font-semibold leading-none ${catStyle.textClass}`}
          >
            {formatWeightRangeValues(entry.minWeightKg, entry.maxWeightKg)}
          </span>
          <span className={`text-[11px] leading-none ${catStyle.mutedTextClass}`}>kg</span>

          {entry.icons && entry.icons.length > 0 && (
            <span className="inline-flex items-center gap-0.5 shrink-0">
              {entry.icons.map((iconId) => {
                const opt = ENTRY_ICON_MAP.get(iconId);
                if (!opt) return null;
                const IconComp = opt.Icon;
                return (
                  <span key={iconId} title={opt.label} aria-label={opt.label}>
                    <IconComp
                      className={`w-3 h-3 md:w-3.5 md:h-3.5 ${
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
        <div className={`mt-0.5 text-[11px] font-mono ${catStyle.subduedTextClass}`}>
          {formatShortDate(week.startDate)}
        </div>
      </div>
    );
  };

  return (
    <section id="grid" aria-labelledby="matrix-heading" className="space-y-4">
      <h1 id="matrix-heading" className="sr-only">
        Exercises & Weights
      </h1>

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex items-center max-w-full" data-sheet-menu-root>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg max-w-full">
            <div
              className="flex items-center gap-1 overflow-x-auto min-w-0"
              role="tablist"
              aria-label="Hojas de ejercicios"
              onScroll={() => {
                if (sheetMenu) {
                  setSheetMenu(null);
                  setConfirmDeleteSheet(false);
                }
              }}
            >
              {sheets.map((sheet) => {
                const active = sheet.id === activeSheetId;
                const isRenaming = renamingSheetId === sheet.id;
                const isMenuOpen = sheetMenu?.sheetId === sheet.id;

                if (isRenaming) {
                  return (
                    <form
                      key={sheet.id}
                      onSubmit={(e) => {
                        e.preventDefault();
                        commitRename();
                      }}
                      className="inline-flex items-center gap-1 bg-white rounded-md px-1.5 py-0.5 shadow-xs shrink-0"
                    >
                      <input
                        type="text"
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') {
                            e.stopPropagation();
                            cancelRename();
                          }
                        }}
                        maxLength={60}
                        autoFocus
                        aria-label="Nuevo nombre de la hoja"
                        className="w-28 sm:w-32 px-1.5 py-1 text-xs font-medium text-slate-900 bg-transparent focus:outline-none"
                      />
                      <button
                        type="submit"
                        title="Guardar nombre"
                        aria-label="Guardar nombre"
                        className="p-1 rounded text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={cancelRename}
                        title="Cancelar"
                        aria-label="Cancelar edición"
                        className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </form>
                  );
                }

                return (
                  <div
                    key={sheet.id}
                    className={`inline-flex items-center rounded-md transition-colors shrink-0 ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white/40'
                    }`}
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        onSelectSheet(sheet.id);
                        setSheetMenu(null);
                        setConfirmDeleteSheet(false);
                      }}
                      onDoubleClick={() => startRename(sheet)}
                      title="Doble clic para editar nombre"
                      className="pl-3 pr-1 py-1.5 min-h-[34px] text-xs font-medium cursor-pointer whitespace-nowrap"
                    >
                      {sheet.name}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmDeleteSheet(false);
                        if (isMenuOpen) {
                          setSheetMenu(null);
                          return;
                        }
                        const rect = e.currentTarget.getBoundingClientRect();
                        const menuWidth = 224;
                        const left = Math.min(
                          Math.max(12, rect.left),
                          window.innerWidth - menuWidth - 12
                        );
                        setSheetMenu({
                          sheetId: sheet.id,
                          top: rect.bottom + 6,
                          left,
                        });
                      }}
                      aria-haspopup="menu"
                      aria-expanded={isMenuOpen}
                      aria-label={`Opciones de ${sheet.name}`}
                      title={`Opciones de ${sheet.name}`}
                      className={`pr-1.5 pl-0.5 py-1.5 min-h-[34px] rounded-r-md flex items-center justify-center transition-colors cursor-pointer ${
                        isMenuOpen
                          ? 'text-slate-900'
                          : 'text-slate-400 hover:text-slate-700'
                      }`}
                    >
                      <MoreVertical className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setSheetMenu(null);
                setConfirmDeleteSheet(false);
                onCreateSheet();
              }}
              title="Nueva hoja"
              aria-label="Nueva hoja"
              className="px-2 py-1.5 min-h-[34px] rounded-md text-slate-600 hover:text-slate-900 hover:bg-white/70 transition-colors cursor-pointer shrink-0 flex items-center justify-center"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {sheetMenu && menuSheet && (
            <div
              data-sheet-menu-dropdown
              role="menu"
              aria-label={`Acciones para ${menuSheet.name}`}
              style={{ top: sheetMenu.top, left: sheetMenu.left }}
              className="fixed w-56 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-50"
            >
              <div className="px-3 py-1 text-[11px] font-medium text-slate-400 truncate border-b border-slate-100 mb-1">
                {menuSheet.name}
              </div>
              <button
                type="button"
                role="menuitem"
                onClick={() => startRename(menuSheet)}
                className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                <span>Editar nombre</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setSheetMenu(null);
                  setConfirmDeleteSheet(false);
                  onDuplicateSheet(menuSheet.id);
                }}
                className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                <span>Duplicar hoja</span>
              </button>

              <div className="my-1 border-t border-slate-100" />

              {!confirmDeleteSheet ? (
                <button
                  type="button"
                  role="menuitem"
                  disabled={sheets.length <= 1}
                  onClick={() => setConfirmDeleteSheet(true)}
                  className="w-full px-3 py-2 text-left text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-40 disabled:pointer-events-none flex items-center gap-2 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {sheets.length <= 1 ? 'No se puede borrar la única hoja' : 'Eliminar hoja'}
                  </span>
                </button>
              ) : (
                <div className="px-3 py-2 space-y-2 bg-red-50/70">
                  <p className="text-[11px] font-medium text-red-800 leading-snug">
                    ¿Eliminar &ldquo;{menuSheet.name}&rdquo; y sus ejercicios?
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSheetMenu(null);
                        setConfirmDeleteSheet(false);
                        onDeleteSheet(menuSheet.id);
                      }}
                      className="flex-1 px-2.5 py-1.5 rounded-md bg-red-600 text-white text-[11px] font-semibold hover:bg-red-700 cursor-pointer"
                    >
                      Eliminar
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteSheet(false)}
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

        <div
          className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto max-w-full"
          role="tablist"
          aria-label="Filter by exercise category"
        >
          {CATEGORY_FILTERS.map((cat) => {
            const active = categoryFilter === cat;
            const catStyle = cat === 'All' ? null : getCategoryTagStyle(cat);
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeCategoryFilter(cat)}
                className={`px-3.5 py-1.5 min-h-[34px] text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? catStyle
                      ? `${catStyle.bgClass} ${catStyle.textClass} shadow-xs`
                      : 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {filteredExercises.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            {exercises.length === 0 ? 'No exercises in this sheet yet' : 'No exercises in this category'}
          </h2>
          <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
            {exercises.length === 0
              ? 'Add your core lifts to start tracking min–max weights week by week.'
              : `Add a ${categoryFilter} exercise or switch back to All.`}
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenAddExercise}
              className="px-4 py-2 min-h-[40px] rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors cursor-pointer"
            >
              + New
            </button>
            {exercises.length > 0 && categoryFilter !== 'All' && (
              <button
                type="button"
                onClick={() => onChangeCategoryFilter('All')}
                className="px-4 py-2 min-h-[40px] rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Show All
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-1.5 md:space-y-3">
          <div className="flex items-center justify-between gap-3 px-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
              <span>Exercises</span>
              <span className="font-normal text-slate-400">· {filteredExercises.length}</span>
            </div>
          </div>

          <div
            ref={wheelContainerRef}
            onScroll={scheduleWheelUpdate}
            onTouchStart={() => {
              userInteractingRef.current = true;
              unlockWheelFeedback();
            }}
            onPointerDown={() => {
              userInteractingRef.current = true;
              unlockWheelFeedback();
            }}
            onWheel={() => {
              userInteractingRef.current = true;
              unlockWheelFeedback();
            }}
            className={`wheel-drum ${
              isWheelScrollable ? 'wheel-drum-active pt-6 pb-9 md:pt-0 md:pb-0' : 'py-1 md:py-0'
            } max-h-[58dvh] md:max-h-none overflow-y-auto md:overflow-visible overscroll-y-contain md:overscroll-y-auto px-1 -mx-1 space-y-2.5 sm:space-y-3 snap-y snap-proximity md:snap-none`}
          >
            <div
              key="__new__"
              ref={(node) => {
                if (node) {
                  wheelItemRefs.current.set('__new__', node);
                } else {
                  wheelItemRefs.current.delete('__new__');
                }
              }}
              className="snap-center md:snap-align-none will-change-transform"
            >
              <button
                type="button"
                onClick={onOpenAddExercise}
                className="w-full rounded-2xl shadow-xs transition-all overflow-hidden group bg-slate-200/85 hover:bg-slate-200 border border-slate-300/80 px-4 sm:px-5 py-3.5 min-h-[60px] flex items-center justify-between gap-3 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-orange-500"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Plus className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
                  <span className="text-sm sm:text-[15px] font-semibold text-slate-800 truncate">
                    New
                  </span>
                </span>
                <ChevronRight
                  className="w-4 h-4 shrink-0 text-slate-500 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </button>
            </div>

            {filteredExercises.map((ex) => {
              const isExpanded = expandedSet.has(ex.id);
              const alternatives = alternativesByParent.get(ex.id) ?? [];
              const catStyle = getCategoryTagStyle(ex.category);

              return (
                <div
                  key={ex.id}
                  ref={(node) => {
                    if (node) {
                      wheelItemRefs.current.set(ex.id, node);
                    } else {
                      wheelItemRefs.current.delete(ex.id);
                    }
                  }}
                  className="space-y-2 snap-center md:snap-align-none will-change-transform"
                >
                  <div
                    className={`relative rounded-2xl shadow-xs transition-all overflow-hidden group ${catStyle.bgClass} ${catStyle.hoverBgClass} ${catStyle.borderClass}`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectExercise(ex.id)}
                      aria-label={`Ver pesos de ${ex.name}`}
                      className="absolute inset-0 rounded-2xl cursor-pointer focus-visible:outline-2 focus-visible:outline-orange-500"
                    />

                    {ex.assignedDay && (
                      <span
                        aria-label={`Día asignado: ${ex.assignedDay}`}
                        className={`pointer-events-none absolute top-1.5 right-3 z-20 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-md text-[10px] font-bold leading-none tracking-tight ${catStyle.tabBarBgClass} ${catStyle.textClass}`}
                      >
                        {ex.assignedDay}
                      </span>
                    )}

                    <div className="relative z-10 pointer-events-none px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`text-sm sm:text-[15px] font-semibold truncate ${catStyle.textClass}`}
                          >
                            {ex.name}
                          </span>
                          {ex.notes && ex.notes.length > 0 && (
                            <span
                              title={ex.notes.join(' · ')}
                              aria-label={`Notes: ${ex.notes.join(' · ')}`}
                              className={`${catStyle.subduedTextClass} shrink-0`}
                            >
                              <NoteBubbleIcon className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-0.5 min-w-0">
                          <span className={`text-xs truncate ${catStyle.mutedTextClass}`}>
                            {ex.equipment}
                          </span>
                          {alternatives.length > 0 && (
                            <button
                              type="button"
                              onClick={() => onToggleExpandExercise(ex.id)}
                              aria-expanded={isExpanded}
                              aria-label={
                                isExpanded
                                  ? `Ocultar alternativas de ${ex.name}`
                                  : `Ver alternativas de ${ex.name}`
                              }
                              title={
                                alternatives.length === 1
                                  ? `1 alternativa: ${alternatives[0].name}`
                                  : `${alternatives.length} alternativas`
                              }
                              className={`pointer-events-auto relative z-20 inline-flex items-center justify-center py-1 pl-0.5 pr-1 -my-1 rounded-md transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-orange-500 shrink-0 ${catStyle.altIconClass} ${catStyle.buttonHoverClass}`}
                            >
                              <AlternativeIcon className="w-2.5 h-2.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
                        {renderWeightSummary(ex.id, catStyle)}
                        <ChevronRight
                          className={`w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5 ${catStyle.mutedTextClass} ${
                            ex.assignedDay ? 'mt-4' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="pl-5 sm:pl-8 space-y-2">
                      {alternatives.map((alt) => {
                        const isMenuOpen = openAltMenuId === alt.id;
                        const altStyle = getCategoryTagStyle(alt.category);

                        return (
                          <div
                            key={alt.id}
                            className={`relative rounded-2xl shadow-xs transition-all flex items-center ${altStyle.bgClass} ${altStyle.borderClass}`}
                          >
                            <button
                              type="button"
                              onClick={() => onSelectExercise(alt.id)}
                              className={`relative flex-1 min-w-0 pl-4 pr-2 py-3 rounded-l-2xl flex items-center justify-between gap-3 text-left group cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-orange-500 ${altStyle.hoverBgClass}`}
                            >
                              {alt.assignedDay && (
                                <span
                                  aria-label={`Día asignado: ${alt.assignedDay}`}
                                  className={`pointer-events-none absolute top-1.5 right-2 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-md text-[10px] font-bold leading-none tracking-tight ${altStyle.tabBarBgClass} ${altStyle.textClass}`}
                                >
                                  {alt.assignedDay}
                                </span>
                              )}

                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <AlternativeIcon
                                    className={`w-2.5 h-2.5 shrink-0 ${altStyle.mutedTextClass}`}
                                  />
                                  <span
                                    className={`text-xs sm:text-sm font-semibold truncate ${altStyle.textClass}`}
                                  >
                                    {alt.name}
                                  </span>
                                  {alt.notes && alt.notes.length > 0 && (
                                    <span
                                      title={alt.notes.join(' · ')}
                                      aria-label={`Notes: ${alt.notes.join(' · ')}`}
                                      className={`${altStyle.subduedTextClass} shrink-0`}
                                    >
                                      <NoteBubbleIcon className="w-2.5 h-2.5" />
                                    </span>
                                  )}
                                </div>
                                <div className={`mt-0.5 text-[11px] truncate ${altStyle.mutedTextClass}`}>
                                  {alt.equipment}
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                {renderWeightSummary(alt.id, altStyle)}
                                <ChevronRight
                                  className={`w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5 ${altStyle.mutedTextClass} ${
                                    alt.assignedDay ? 'mt-4' : ''
                                  }`}
                                  aria-hidden="true"
                                />
                              </div>
                            </button>

                            <div data-alt-menu-root className="relative pr-2 sm:pr-2.5 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenAltMenuId((prev) => (prev === alt.id ? null : alt.id))
                                }
                                aria-haspopup="menu"
                                aria-expanded={isMenuOpen}
                                aria-label={`Opciones para ${alt.name}`}
                                className={`min-h-[40px] min-w-[36px] flex items-center justify-center rounded-xl transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-orange-500 ${altStyle.mutedTextClass} ${altStyle.buttonHoverClass}`}
                              >
                                <MoreVertical className="w-4 h-4" aria-hidden="true" />
                              </button>

                              {isMenuOpen && (
                                <div
                                  role="menu"
                                  aria-label={`Acciones para ${alt.name}`}
                                  className="absolute right-1 top-full mt-1 w-48 bg-white border border-slate-200 rounded-xl shadow-lg py-1 z-40"
                                >
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      setOpenAltMenuId(null);
                                      onPromoteAlternative(alt.id);
                                    }}
                                    className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                                  >
                                    <ArrowUpDown
                                      className="w-3.5 h-3.5 text-slate-500 shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span>Transformar en principal</span>
                                  </button>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      setOpenAltMenuId(null);
                                      onDeleteAlternative(alt.id);
                                    }}
                                    className="w-full px-3 py-2 text-left text-xs font-medium text-red-600 hover:bg-red-50 flex items-center gap-2 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                    <span>Eliminar</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}

                      <button
                        type="button"
                        onClick={() => onOpenAddAlternative(ex)}
                        className="w-full px-4 py-2.5 rounded-2xl border border-dashed border-slate-300 bg-white/80 hover:bg-white text-left flex items-center gap-1.5 text-xs font-medium text-orange-600 hover:text-orange-700 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-orange-600"
                      >
                        <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Nueva alternativa</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
