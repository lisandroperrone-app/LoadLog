import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Check,
  ChevronDown,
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
import { AlternativeIcon, ENTRY_ICON_MAP, NoteBubbleIcon } from '../utils/entryIcons';
import {
  formatDeltaKg,
  formatShortDate,
  formatWeightRangeValues,
} from '../utils/weight';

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
  activeWeekId: string;
  onSelectActiveWeek: (weekId: string) => void;
  onClickCell: (exerciseId: string, weekId: string) => void;
  onAppendWeeks: () => void;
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
  activeWeekId,
  onSelectActiveWeek,
  onClickCell,
  onAppendWeeks,
  onOpenAddExercise,
  expandedExerciseIds,
  onToggleExpandExercise,
  onOpenAddAlternative,
  onDeleteAlternative,
  onPromoteAlternative,
}: WeeklyMatrixProps) {
  const lastAppendTimeRef = useRef<number>(0);
  const tableScrollRef = useRef<HTMLDivElement | null>(null);
  const tableRef = useRef<HTMLTableElement | null>(null);
  const fadeRafRef = useRef<number | null>(null);
  const initialScrollDoneRef = useRef(false);
  const [openAltMenuId, setOpenAltMenuId] = useState<string | null>(null);
  const [sheetMenu, setSheetMenu] = useState<{
    sheetId: string;
    top: number;
    left: number;
  } | null>(null);
  const [confirmDeleteSheet, setConfirmDeleteSheet] = useState(false);
  const [renamingSheetId, setRenamingSheetId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const menuSheet = sheetMenu
    ? sheets.find((s) => s.id === sheetMenu.sheetId) ?? null
    : null;

  const updateWeekScrollFade = useCallback(() => {
    const container = tableScrollRef.current;
    const table = tableRef.current;
    if (!container || !table) return;

    if (window.innerWidth >= 768) {
      weeks.forEach((_, idx) => {
        table.style.removeProperty(`--wk-op-${idx}`);
        table.style.removeProperty(`--wk-bl-${idx}`);
      });
      return;
    }

    const containerRect = container.getBoundingClientRect();
    const exerciseHeader = table.querySelector<HTMLElement>('[data-sticky-exercise-col]');
    const activeHeader = activeWeekId
      ? table.querySelector<HTMLElement>(`[data-week-col="${activeWeekId}"]`)
      : null;

    const leftBarrier = exerciseHeader
      ? exerciseHeader.getBoundingClientRect().right
      : containerRect.left;
    const rightBarrier = containerRect.right;
    const activeRect = activeHeader ? activeHeader.getBoundingClientRect() : null;
    const activeIdx = weeks.findIndex((w) => w.id === activeWeekId);

    const updates: Array<{ idx: number; opacity: string; blur: string }> = [];

    weeks.forEach((wk, idx) => {
      if (wk.id === activeWeekId) {
        updates.push({ idx, opacity: '1', blur: '0px' });
        return;
      }
      const th = table.querySelector<HTMLElement>(`[data-week-col="${wk.id}"]`);
      if (!th) return;

      const r = th.getBoundingClientRect();
      const hiddenLeft = Math.max(0, leftBarrier - r.left);
      const hiddenRight = Math.max(0, r.right - rightBarrier);
      let hiddenActive = 0;

      if (activeRect && activeIdx !== -1) {
        if (idx < activeIdx) {
          hiddenActive = Math.max(0, r.right - activeRect.left);
        } else {
          hiddenActive = Math.max(0, activeRect.right - r.left);
        }
      }

      const maxHidden = Math.max(hiddenLeft, hiddenRight, hiddenActive);
      const threshold = Math.max(40, r.width * 0.72);
      const progress = Math.min(1, maxHidden / threshold);
      const opacity = Math.max(0, 1 - progress * 1.15).toFixed(3);
      const blur = `${(progress * 3.5).toFixed(2)}px`;
      updates.push({ idx, opacity, blur });
    });

    for (const u of updates) {
      table.style.setProperty(`--wk-op-${u.idx}`, u.opacity);
      table.style.setProperty(`--wk-bl-${u.idx}`, u.blur);
    }
  }, [weeks, activeWeekId]);

  const scheduleWeekScrollFade = useCallback(() => {
    if (fadeRafRef.current !== null) return;
    fadeRafRef.current = window.requestAnimationFrame(() => {
      fadeRafRef.current = null;
      updateWeekScrollFade();
    });
  }, [updateWeekScrollFade]);

  useEffect(() => {
    return () => {
      if (fadeRafRef.current !== null) {
        window.cancelAnimationFrame(fadeRafRef.current);
      }
    };
  }, []);

  useEffect(() => {
    initialScrollDoneRef.current = false;
  }, [activeSheetId]);

  useEffect(() => {
    const container = tableScrollRef.current;
    if (!container || weeks.length === 0 || !activeWeekId) return;
    if (!initialScrollDoneRef.current) {
      const activeIdx = weeks.findIndex((w) => w.id === activeWeekId);
      if (activeIdx <= 0) {
        initialScrollDoneRef.current = true;
      } else {
        const targetIdx = Math.max(0, activeIdx - 1);
        const targetHeader = container.querySelector<HTMLElement>(
          `[data-week-col="${weeks[targetIdx].id}"]`
        );
        const stickyHeader = container.querySelector<HTMLElement>('[data-sticky-exercise-col]');
        if (targetHeader && stickyHeader) {
          container.scrollLeft = Math.max(0, targetHeader.offsetLeft - stickyHeader.offsetWidth);
          initialScrollDoneRef.current = true;
        }
      }
    }
    scheduleWeekScrollFade();
  }, [weeks, activeWeekId, activeSheetId, exercises.length, categoryFilter, scheduleWeekScrollFade]);

  useEffect(() => {
    window.addEventListener('resize', scheduleWeekScrollFade);
    return () => window.removeEventListener('resize', scheduleWeekScrollFade);
  }, [scheduleWeekScrollFade]);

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

  const handleHorizontalScroll = (e: React.UIEvent<HTMLDivElement>) => {
    scheduleWeekScrollFade();
    const el = e.currentTarget;
    if (el.scrollWidth <= el.clientWidth + 8) return;
    if (el.scrollLeft <= 12) return;

    const distanceToRight = el.scrollWidth - (el.scrollLeft + el.clientWidth);
    if (distanceToRight <= 64) {
      const now = Date.now();
      if (now - lastAppendTimeRef.current > 350) {
        lastAppendTimeRef.current = now;
        onAppendWeeks();
      }
    }
  };

  const entryMap = new Map<string, WeeklyEntry>();

  for (const entry of entries) {
    entryMap.set(`${entry.exerciseId}__${entry.weekId}`, entry);
  }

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

  const getMaxDeltaFromPriorWeek = (
    exerciseId: string,
    weekIndex: number,
    maxWeightKg: number
  ): number | null => {
    for (let i = weekIndex - 1; i >= 0; i--) {
      const prior = entryMap.get(`${exerciseId}__${weeks[i].id}`);
      if (prior) {
        return maxWeightKg - prior.maxWeightKg;
      }
    }
    return null;
  };

  const getWeekFadeStyle = (weekIdx: number, isActiveCol: boolean): React.CSSProperties | undefined => {
    if (isActiveCol) return undefined;
    return {
      opacity: `var(--wk-op-${weekIdx}, 1)`,
      filter: `blur(var(--wk-bl-${weekIdx}, 0px))`,
    };
  };

  const renderWeekCells = (
    ex: Exercise,
    rowBgClass: string,
    compact = false
  ) => {
    return weeks.map((wk, weekIdx) => {
      const entry = entryMap.get(`${ex.id}__${wk.id}`);
      const isActiveCol = wk.id === activeWeekId;
      const stickyActiveCellClasses = isActiveCol
        ? 'sticky left-[140px] right-0 z-10 md:static md:left-auto md:right-auto md:z-auto bg-orange-50 border-r border-orange-200/80 shadow-[-3px_0_8px_-3px_rgba(15,23,42,0.08),3px_0_8px_-3px_rgba(15,23,42,0.08)] md:shadow-none'
        : `${rowBgClass} border-r border-slate-100`;
      const fadeStyle = getWeekFadeStyle(weekIdx, isActiveCol);

      if (!entry) {
        return (
          <td
            key={wk.id}
            className={`p-0 border-b border-slate-200 last:border-r-0 ${stickyActiveCellClasses}`}
          >
            <button
              type="button"
              onClick={() => onClickCell(ex.id, wk.id)}
              aria-label={`Log ${ex.name} for week of ${formatShortDate(wk.startDate)}`}
              className={`w-full ${
                compact ? 'min-h-[50px] md:min-h-[52px]' : 'min-h-[58px] md:min-h-[60px]'
              } px-2 md:px-3 py-2 flex items-center justify-end text-xs text-slate-300 hover:text-orange-600 hover:bg-orange-50/50 transition-colors cursor-pointer group focus-visible:outline-2 focus-visible:outline-orange-600`}
            >
              <span style={fadeStyle}>
                <span className="group-hover:hidden">—</span>
                <span className="hidden group-hover:inline font-medium">+ Log</span>
              </span>
            </button>
          </td>
        );
      }

      const deltaMaxKg = getMaxDeltaFromPriorWeek(ex.id, weekIdx, entry.maxWeightKg);

      return (
        <td
          key={wk.id}
          className={`p-0 border-b border-slate-200 last:border-r-0 ${stickyActiveCellClasses}`}
        >
          <button
            type="button"
            onClick={() => onClickCell(ex.id, wk.id)}
            title={entry.notes ? `Note: ${entry.notes}` : 'Click to edit'}
            className={`relative w-full ${
              compact ? 'min-h-[50px] md:min-h-[52px]' : 'min-h-[58px] md:min-h-[60px]'
            } pl-4 pr-2 md:pl-6 md:pr-3 py-2 flex items-center justify-end text-right hover:bg-slate-100/60 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-orange-600`}
          >
            <div
              style={fadeStyle}
              className="w-full flex flex-col items-end"
            >
              {entry.notes && entry.notes.trim().length > 0 && (
                <span
                  className="absolute bottom-1.5 left-1.5 md:left-2 text-slate-400"
                  title={entry.notes}
                  aria-label={`Nota: ${entry.notes}`}
                >
                  <NoteBubbleIcon className="w-2.5 h-2.5" />
                </span>
              )}

              <div className="flex items-center justify-end gap-1 whitespace-nowrap">
                {entry.minIcons && entry.minIcons.length > 0 && (
                  <span className="inline-flex items-center gap-0.5 shrink-0">
                    {entry.minIcons.map((iconId) => {
                      const opt = ENTRY_ICON_MAP.get(iconId);
                      if (!opt) return null;
                      const IconComp = opt.Icon;
                      return (
                        <span key={iconId} title={`Mín: ${opt.label}`} aria-label={`Mín: ${opt.label}`}>
                          <IconComp
                            className={`w-3 h-3 md:w-3.5 md:h-3.5 ${opt.colorClass}`}
                            aria-hidden="true"
                          />
                        </span>
                      );
                    })}
                  </span>
                )}

                <span className="font-mono tabular-nums text-xs md:text-[13px] font-semibold text-slate-900 leading-none">
                  {formatWeightRangeValues(entry.minWeightKg, entry.maxWeightKg)}
                </span>
                <span className="text-[10px] md:text-[11px] text-slate-500 leading-none">kg</span>

                {entry.icons && entry.icons.length > 0 && (
                  <span className="inline-flex items-center gap-0.5 shrink-0">
                    {entry.icons.map((iconId) => {
                      const opt = ENTRY_ICON_MAP.get(iconId);
                      if (!opt) return null;
                      const IconComp = opt.Icon;
                      return (
                        <span key={iconId} title={opt.label} aria-label={opt.label}>
                          <IconComp
                            className={`w-3 h-3 md:w-3.5 md:h-3.5 ${opt.colorClass}`}
                            aria-hidden="true"
                          />
                        </span>
                      );
                    })}
                  </span>
                )}
              </div>

              <div className="mt-1 text-[10px] md:text-[11px] font-mono tabular-nums">
                {deltaMaxKg === null ? (
                  <span className="text-slate-400">Base</span>
                ) : (
                  <span
                    className={`font-medium ${
                      deltaMaxKg > 0.01
                        ? 'text-emerald-700'
                        : deltaMaxKg < -0.01
                        ? 'text-amber-700'
                        : 'text-slate-500'
                    }`}
                  >
                    {deltaMaxKg > 0.01 || deltaMaxKg < -0.01
                      ? `${formatDeltaKg(deltaMaxKg)} max`
                      : 'Same max'}
                  </span>
                )}
              </div>
            </div>
          </button>
        </td>
      );
    });
  };

  return (
    <section id="grid" aria-labelledby="matrix-heading" className="space-y-4">
      <h1 id="matrix-heading" className="sr-only">
        Week-by-Week Weight Matrix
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
                          : active
                          ? 'text-slate-400 hover:text-slate-700'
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
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeCategoryFilter(cat)}
                className={`px-3.5 py-1.5 min-h-[34px] text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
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
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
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
              New Exercise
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
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div
            ref={tableScrollRef}
            className="overflow-x-auto overscroll-x-contain touch-manipulation"
            onScroll={handleHorizontalScroll}
          >
            <table ref={tableRef} className="w-full border-separate border-spacing-0 text-left">
              <thead>
                <tr>
                  <th
                    scope="col"
                    data-sticky-exercise-col
                    className="sticky left-0 z-30 bg-slate-50 min-w-[140px] w-[140px] max-w-[140px] md:min-w-[230px] md:w-[230px] md:max-w-none px-3 md:px-4 py-2.5 text-xs font-semibold text-slate-600 border-b border-r border-slate-200 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.08)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span>Exercise</span>
                      <button
                        type="button"
                        onClick={onOpenAddExercise}
                        className="px-2.5 py-1 rounded-md bg-slate-900 text-[11px] font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        + New
                      </button>
                    </div>
                  </th>
                  {weeks.map((wk, weekIdx) => {
                    const isActive = wk.id === activeWeekId;
                    return (
                      <th
                        key={wk.id}
                        scope="col"
                        data-week-col={wk.id}
                        className={`min-w-[114px] md:min-w-[152px] px-2 md:px-3 py-2.5 text-right border-b border-slate-200 last:border-r-0 transition-colors ${
                          isActive
                            ? 'sticky left-[140px] right-0 z-20 md:static md:left-auto md:right-auto md:z-auto bg-orange-50 border-r border-orange-200/80 shadow-[-3px_0_8px_-3px_rgba(15,23,42,0.08),3px_0_8px_-3px_rgba(15,23,42,0.08)] md:shadow-none'
                            : 'bg-slate-50 border-r border-slate-100'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectActiveWeek(wk.id)}
                          title={`Set week of ${formatShortDate(wk.startDate)} as active week`}
                          className="w-full text-right group cursor-pointer focus-visible:outline-2 focus-visible:outline-orange-600 rounded"
                        >
                          <div
                            style={getWeekFadeStyle(weekIdx, isActive)}
                            className="flex items-center justify-end gap-1.5"
                          >
                            {isActive && (
                              <span className="text-[10px] md:text-[11px] font-semibold text-orange-600">
                                Active
                              </span>
                            )}
                            <span
                              className={`font-mono text-xs font-semibold ${
                                isActive ? 'text-slate-900' : 'text-slate-700 group-hover:text-slate-900'
                              }`}
                            >
                              {formatShortDate(wk.startDate)}
                            </span>
                          </div>
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>

              <tbody className="[&_tr:last-child>th]:border-b-0 [&_tr:last-child>td]:border-b-0">
                {filteredExercises.map((ex) => {
                  const isSelectedRow = ex.id === selectedExerciseId;
                  const isExpanded = expandedSet.has(ex.id);
                  const alternatives = alternativesByParent.get(ex.id) ?? [];
                  const rowBgClass = isSelectedRow ? 'bg-orange-50' : 'bg-white';

                  return (
                    <React.Fragment key={ex.id}>
                      <tr
                        className={`transition-colors ${
                          isSelectedRow ? 'bg-orange-50' : 'hover:bg-slate-50/60'
                        }`}
                      >
                        <th
                          scope="row"
                          className={`sticky left-0 z-20 p-0 font-normal border-b border-r border-slate-200 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.08)] transition-colors min-w-[140px] w-[140px] max-w-[140px] md:min-w-[230px] md:w-[230px] md:max-w-none ${rowBgClass}`}
                        >
                          <div>
                            <button
                              type="button"
                              onClick={() => onSelectExercise(ex.id)}
                              className="w-full px-3 md:px-4 pt-2.5 md:pt-3 pb-1 text-left group cursor-pointer focus-visible:outline-2 focus-visible:outline-orange-600 rounded"
                            >
                              <div className="flex items-center justify-between gap-1.5 md:gap-2">
                                <span
                                  className={`text-[13px] md:text-sm font-semibold truncate ${
                                    isSelectedRow
                                      ? 'text-orange-700'
                                      : 'text-slate-900 group-hover:text-orange-600'
                                  }`}
                                >
                                  {ex.name}
                                </span>
                                <ChevronRight
                                  className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                                    isSelectedRow
                                      ? 'text-orange-600 translate-x-0.5'
                                      : 'text-slate-300 group-hover:text-slate-500'
                                  }`}
                                  aria-hidden="true"
                                />
                              </div>
                              <div className="mt-0.5 text-[11px] md:text-xs text-slate-500 truncate">
                                {ex.category} · {ex.equipment}
                              </div>
                            </button>

                            <div className="px-3 md:px-4 pb-2 md:pb-2.5 flex items-center gap-1.5 text-slate-400">
                              <button
                                type="button"
                                onClick={() => onToggleExpandExercise(ex.id)}
                                aria-expanded={isExpanded}
                                aria-label={
                                  isExpanded
                                    ? `Ocultar alternativas de ${ex.name}`
                                    : `Ver alternativas de ${ex.name}`
                                }
                                title={isExpanded ? 'Ocultar alternativas' : 'Alternativas'}
                                className="inline-flex items-center gap-1 p-0.5 -ml-0.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-orange-600"
                              >
                                <ChevronDown
                                  className={`w-3.5 h-3.5 transition-transform ${
                                    isExpanded ? 'rotate-180 text-orange-600' : ''
                                  }`}
                                  aria-hidden="true"
                                />
                                {alternatives.length > 0 && (
                                  <span
                                    title={
                                      alternatives.length === 1
                                        ? `1 alternativa: ${alternatives[0].name}`
                                        : `${alternatives.length} alternativas`
                                    }
                                    aria-label={`${alternatives.length} alternativas`}
                                  >
                                    <AlternativeIcon className="w-3 h-3" />
                                  </span>
                                )}
                              </button>

                              {ex.notes && ex.notes.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => onSelectExercise(ex.id)}
                                  title={ex.notes.join(' · ')}
                                  aria-label={`Notes: ${ex.notes.join(' · ')}`}
                                  className="inline-flex items-center p-0.5 rounded text-slate-400 hover:text-slate-600 cursor-pointer"
                                >
                                  <NoteBubbleIcon className="w-2.5 h-2.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </th>

                        {renderWeekCells(ex, rowBgClass)}
                      </tr>

                      {isExpanded && (
                        <>
                          {alternatives.map((alt) => {
                            const isAltSelected = alt.id === selectedExerciseId;
                            const isMenuOpen = openAltMenuId === alt.id;
                            const altBgClass = isAltSelected ? 'bg-orange-50' : 'bg-slate-50';
                            return (
                              <tr
                                key={alt.id}
                                className={`transition-colors ${altBgClass}`}
                              >
                                <th
                                  scope="row"
                                  className={`sticky left-0 ${
                                    isMenuOpen ? 'z-30' : 'z-20'
                                  } p-0 font-normal border-b border-r border-slate-200 border-l-2 border-l-slate-300 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.08)] transition-colors min-w-[140px] w-[140px] max-w-[140px] md:min-w-[230px] md:w-[230px] md:max-w-none ${altBgClass}`}
                                >
                                  <div className="relative">
                                    <button
                                      type="button"
                                      onClick={() => onSelectExercise(alt.id)}
                                      className="w-full pl-3.5 pr-7 md:pl-7 md:pr-9 py-2 md:py-2.5 text-left group cursor-pointer focus-visible:outline-2 focus-visible:outline-orange-600 rounded"
                                    >
                                      <div
                                        className={`text-xs font-semibold truncate ${
                                          isAltSelected
                                            ? 'text-orange-700'
                                            : 'text-slate-800 group-hover:text-orange-600'
                                        }`}
                                      >
                                        {alt.name}
                                      </div>
                                      <div className="mt-0.5 text-[10px] md:text-[11px] text-slate-500 truncate">
                                        {alt.category} · {alt.equipment}
                                      </div>
                                      {alt.notes && alt.notes.length > 0 && (
                                        <div
                                          className="mt-1 flex items-center text-slate-400"
                                          title={alt.notes.join(' · ')}
                                          aria-label={`Notes: ${alt.notes.join(' · ')}`}
                                        >
                                          <NoteBubbleIcon className="w-2.5 h-2.5" />
                                        </div>
                                      )}
                                    </button>

                                    <div
                                      data-alt-menu-root
                                      className="absolute right-1 md:right-2 top-1/2 -translate-y-1/2"
                                    >
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setOpenAltMenuId((prev) =>
                                            prev === alt.id ? null : alt.id
                                          )
                                        }
                                        aria-haspopup="menu"
                                        aria-expanded={isMenuOpen}
                                        aria-label={`Opciones para ${alt.name}`}
                                        className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-orange-600"
                                      >
                                        <MoreVertical className="w-3.5 h-3.5" aria-hidden="true" />
                                      </button>

                                      {isMenuOpen && (
                                        <div
                                          role="menu"
                                          aria-label={`Acciones para ${alt.name}`}
                                          className="absolute left-0 md:left-auto md:right-0 top-full mt-1 w-48 bg-white border border-slate-200 rounded-xl shadow-lg py-1 z-40"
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
                                </th>

                                {renderWeekCells(alt, altBgClass, true)}
                              </tr>
                            );
                          })}

                          <tr className="bg-slate-50">
                            <th
                              scope="row"
                              className="sticky left-0 z-20 pl-3.5 pr-3 md:pl-7 md:pr-4 py-2 font-normal border-b border-r border-slate-200 border-l-2 border-l-orange-300 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.08)] bg-slate-50 min-w-[140px] w-[140px] max-w-[140px] md:min-w-[230px] md:w-[230px] md:max-w-none"
                            >
                              <button
                                type="button"
                                onClick={() => onOpenAddAlternative(ex)}
                                className="w-full py-1.5 text-left flex items-center gap-1.5 text-[11px] md:text-xs font-medium text-orange-600 hover:text-orange-700 cursor-pointer focus-visible:outline-2 focus-visible:outline-orange-600 rounded"
                              >
                                <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span className="truncate">Nueva alternativa</span>
                              </button>
                            </th>

                            {weeks.map((wk, weekIdx) => {
                              const isActiveCol = wk.id === activeWeekId;
                              return (
                                <td
                                  key={wk.id}
                                  className={`p-0 border-b border-slate-200 last:border-r-0 ${
                                    isActiveCol
                                      ? 'sticky left-[140px] right-0 z-10 md:static md:left-auto md:right-auto md:z-auto bg-orange-50 border-r border-orange-200/80 shadow-[-3px_0_8px_-3px_rgba(15,23,42,0.08),3px_0_8px_-3px_rgba(15,23,42,0.08)] md:shadow-none'
                                      : 'bg-slate-50 border-r border-slate-100'
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => onOpenAddAlternative(ex)}
                                    aria-label={`Nueva alternativa para ${ex.name}`}
                                    className="w-full min-h-[46px] px-2 md:px-3 py-2 flex items-center justify-end text-xs text-slate-300 hover:text-orange-600 hover:bg-orange-50/30 transition-colors cursor-pointer"
                                  >
                                    <span style={getWeekFadeStyle(weekIdx, isActiveCol)}>—</span>
                                  </button>
                                </td>
                              );
                            })}
                          </tr>
                        </>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
