import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  MoreVertical,
  Plus,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  Exercise,
  ExerciseCategory,
  WEEKDAY_CODES,
  WeekdayCode,
  WeekColumn,
  WeeklyEntry,
} from '../types/tracker';
import { getCategoryTagStyle } from '../utils/categoryColors';
import { CategoryIcon } from '../utils/categoryIcons';
import { AlternativeIcon, ENTRY_ICON_MAP, NoteBubbleIcon } from '../utils/entryIcons';
import { triggerWheelTick, unlockWheelFeedback } from '../utils/haptics';
import {
  formatShortDate,
  formatWeightRangeValues,
  getExerciseDisplayDay,
  WEEKDAY_LABELS,
} from '../utils/weight';

interface WeeklyMatrixProps {
  exercises: Exercise[];
  weeks: WeekColumn[];
  entries: WeeklyEntry[];
  categoryFilter: ExerciseCategory | 'All';
  onChangeCategoryFilter: (category: ExerciseCategory | 'All') => void;
  dayFilter: WeekdayCode | 'All';
  onChangeDayFilter: (day: WeekdayCode | 'All') => void;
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

type CardZoomLevel = 1 | 2 | 3 | 4 | 5;

const CARD_ZOOM_STORAGE_KEY = 'loadlog.cardZoom.v1';
const DEFAULT_CARD_ZOOM: CardZoomLevel = 3;
const PINCH_STEP_PX = 42;

interface ZoomLayoutConfig {
  gridClass: string;
  cardClass: string;
  newCardClass: string;
  iconTileClass: string;
  iconClass: string;
  dayBadgeClass: string;
  titleClass: string;
  metaClass: string;
  weightValueClass: string;
  weightUnitClass: string;
  dateClass: string;
  entryIconClass: string;
  showEquipment: boolean;
  showDate: boolean;
}

const ZOOM_CONFIGS: Record<CardZoomLevel, ZoomLayoutConfig> = {
  1: {
    gridClass: 'grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5 sm:gap-3',
    cardClass: 'rounded-2xl p-2.5 sm:p-3 min-h-[116px] sm:min-h-[126px]',
    newCardClass: 'rounded-2xl p-2.5 sm:p-3 min-h-[116px] sm:min-h-[126px]',
    iconTileClass: 'w-8 h-8 rounded-lg',
    iconClass: 'w-4 h-4',
    dayBadgeClass: 'w-6 h-6 text-[10px]',
    titleClass: 'mt-2.5 text-xs font-semibold leading-tight line-clamp-2',
    metaClass: 'text-[10px]',
    weightValueClass: 'text-xs font-semibold',
    weightUnitClass: 'text-[10px]',
    dateClass: 'text-[10px]',
    entryIconClass: 'w-2.5 h-2.5',
    showEquipment: false,
    showDate: false,
  },
  2: {
    gridClass: 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-3.5',
    cardClass: 'rounded-2xl p-3.5 sm:p-4 min-h-[154px] sm:min-h-[164px]',
    newCardClass: 'rounded-2xl p-3.5 sm:p-4 min-h-[154px] sm:min-h-[164px]',
    iconTileClass: 'w-9 h-9 rounded-xl',
    iconClass: 'w-[18px] h-[18px]',
    dayBadgeClass: 'w-7 h-7 text-[11px]',
    titleClass: 'mt-3 text-[13px] sm:text-sm font-semibold leading-snug line-clamp-2',
    metaClass: 'text-[11px]',
    weightValueClass: 'text-xs sm:text-[13px] font-semibold',
    weightUnitClass: 'text-[10px]',
    dateClass: 'text-[10px]',
    entryIconClass: 'w-3 h-3',
    showEquipment: true,
    showDate: true,
  },
  3: {
    gridClass: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4',
    cardClass: 'rounded-3xl p-4 sm:p-5 min-h-[178px] sm:min-h-[196px]',
    newCardClass: 'rounded-3xl p-4 sm:p-5 min-h-[178px] sm:min-h-[196px]',
    iconTileClass: 'w-10 h-10 sm:w-11 sm:h-11 rounded-xl',
    iconClass: 'w-5 h-5',
    dayBadgeClass: 'w-7 h-7 sm:w-8 sm:h-8 text-[11px]',
    titleClass: 'mt-3.5 sm:mt-4 text-sm sm:text-base font-semibold leading-snug line-clamp-2',
    metaClass: 'text-xs',
    weightValueClass: 'text-sm font-semibold',
    weightUnitClass: 'text-[11px]',
    dateClass: 'text-[11px]',
    entryIconClass: 'w-3.5 h-3.5',
    showEquipment: true,
    showDate: true,
  },
  4: {
    gridClass: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5',
    cardClass: 'rounded-3xl p-5 sm:p-6 min-h-[196px] sm:min-h-[214px]',
    newCardClass: 'rounded-3xl p-5 sm:p-6 min-h-[196px] sm:min-h-[214px]',
    iconTileClass: 'w-12 h-12 rounded-2xl',
    iconClass: 'w-6 h-6',
    dayBadgeClass: 'w-8 h-8 text-xs',
    titleClass: 'mt-4 text-lg font-semibold leading-snug line-clamp-2',
    metaClass: 'text-xs sm:text-sm',
    weightValueClass: 'text-base font-semibold',
    weightUnitClass: 'text-xs',
    dateClass: 'text-xs',
    entryIconClass: 'w-3.5 h-3.5',
    showEquipment: true,
    showDate: true,
  },
  5: {
    gridClass: 'grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-6',
    cardClass: 'rounded-3xl p-6 sm:p-7 min-h-[214px] sm:min-h-[236px]',
    newCardClass: 'rounded-3xl p-6 sm:p-7 min-h-[214px] sm:min-h-[236px]',
    iconTileClass: 'w-13 h-13 rounded-2xl',
    iconClass: 'w-6 h-6',
    dayBadgeClass: 'w-9 h-9 text-xs',
    titleClass: 'mt-5 text-xl sm:text-2xl font-semibold leading-tight line-clamp-2',
    metaClass: 'text-sm',
    weightValueClass: 'text-lg font-semibold',
    weightUnitClass: 'text-xs',
    dateClass: 'text-xs',
    entryIconClass: 'w-4 h-4',
    showEquipment: true,
    showDate: true,
  },
};

function loadInitialZoom(): CardZoomLevel {
  try {
    const raw = window.localStorage.getItem(CARD_ZOOM_STORAGE_KEY);
    const num = Number(raw);
    if (num >= 1 && num <= 5 && Number.isInteger(num)) {
      return num as CardZoomLevel;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_CARD_ZOOM;
}

function getTouchDistance(touches: TouchList | React.TouchList): number {
  const dx = touches[0].clientX - touches[1].clientX;
  const dy = touches[0].clientY - touches[1].clientY;
  return Math.hypot(dx, dy);
}

export function WeeklyMatrix({
  exercises,
  weeks,
  entries,
  categoryFilter,
  onChangeCategoryFilter,
  dayFilter,
  onChangeDayFilter,
  selectedExerciseId: _selectedExerciseId,
  onSelectExercise,
  onOpenAddExercise,
  expandedExerciseIds,
  onToggleExpandExercise,
  onOpenAddAlternative,
  onDeleteAlternative,
  onPromoteAlternative,
}: WeeklyMatrixProps) {
  const [openAltMenuId, setOpenAltMenuId] = useState<string | null>(null);
  const [openFilterMenu, setOpenFilterMenu] = useState<'category' | 'day' | null>(null);
  const [zoomLevel, setZoomLevel] = useState<CardZoomLevel>(loadInitialZoom);

  const gridRef = useRef<HTMLDivElement | null>(null);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<CardZoomLevel>(DEFAULT_CARD_ZOOM);
  const wheelZoomAccumRef = useRef<number>(0);

  const zoomConfig = ZOOM_CONFIGS[zoomLevel];

  const updateZoom = useCallback((next: CardZoomLevel) => {
    const clamped = Math.min(5, Math.max(1, next)) as CardZoomLevel;
    setZoomLevel((prev) => {
      if (prev === clamped) return prev;
      triggerWheelTick();
      try {
        window.localStorage.setItem(CARD_ZOOM_STORAGE_KEY, String(clamped));
      } catch {
        // ignore storage errors
      }
      return clamped;
    });
  }, []);

  useEffect(() => {
    const node = gridRef.current;
    if (!node) return;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        unlockWheelFeedback();
        pinchStartDistRef.current = getTouchDistance(e.touches);
        pinchStartZoomRef.current = zoomLevel;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchStartDistRef.current !== null) {
        e.preventDefault();
        const currentDist = getTouchDistance(e.touches);
        const delta = currentDist - pinchStartDistRef.current;
        const steps = Math.trunc(delta / PINCH_STEP_PX);
        if (steps !== 0) {
          const targetZoom = Math.min(
            5,
            Math.max(1, pinchStartZoomRef.current + steps)
          ) as CardZoomLevel;
          if (targetZoom !== zoomLevel) {
            updateZoom(targetZoom);
          }
        }
      }
    };

    const handleTouchEnd = () => {
      if (pinchStartDistRef.current !== null) {
        pinchStartDistRef.current = null;
      }
    };

    const handleWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      unlockWheelFeedback();
      wheelZoomAccumRef.current += e.deltaY;
      if (Math.abs(wheelZoomAccumRef.current) >= 48) {
        const direction = wheelZoomAccumRef.current < 0 ? 1 : -1;
        wheelZoomAccumRef.current = 0;
        updateZoom((zoomLevel + direction) as CardZoomLevel);
      }
    };

    node.addEventListener('touchstart', handleTouchStart, { passive: true });
    node.addEventListener('touchmove', handleTouchMove, { passive: false });
    node.addEventListener('touchend', handleTouchEnd, { passive: true });
    node.addEventListener('touchcancel', handleTouchEnd, { passive: true });
    node.addEventListener('wheel', handleWheel, { passive: false });

    return () => {
      node.removeEventListener('touchstart', handleTouchStart);
      node.removeEventListener('touchmove', handleTouchMove);
      node.removeEventListener('touchend', handleTouchEnd);
      node.removeEventListener('touchcancel', handleTouchEnd);
      node.removeEventListener('wheel', handleWheel);
    };
  }, [zoomLevel, updateZoom]);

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
    if (!openFilterMenu) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('[data-filter-menu-root]')) {
        setOpenFilterMenu(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenFilterMenu(null);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openFilterMenu]);

  const entryMap = useMemo(() => {
    const map = new Map<string, WeeklyEntry>();
    for (const entry of entries) {
      map.set(`${entry.exerciseId}__${entry.weekId}`, entry);
    }
    return map;
  }, [entries]);

  const displayDayByExerciseId = useMemo(() => {
    const map = new Map<string, WeekdayCode | undefined>();
    for (const ex of exercises) {
      map.set(ex.id, getExerciseDisplayDay(ex, entries));
    }
    return map;
  }, [exercises, entries]);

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

  const matchesExerciseFilter = (ex: Exercise) => {
    const matchesCat = categoryFilter === 'All' || ex.category === categoryFilter;
    const exDay = displayDayByExerciseId.get(ex.id);
    const matchesDay = dayFilter === 'All' || exDay === dayFilter;
    return matchesCat && matchesDay;
  };

  const filteredExercises = topLevelExercises.filter((ex) => {
    if (matchesExerciseFilter(ex)) return true;
    const alts = alternativesByParent.get(ex.id) ?? [];
    return alts.some(matchesExerciseFilter);
  });

  const hasActiveFilters = categoryFilter !== 'All' || dayFilter !== 'All';

  const renderCardWeightSummary = (exerciseId: string) => {
    const latest = getLatestLoggedForExercise(exerciseId);
    if (!latest) {
      return (
        <span className={`text-slate-400 ${zoomConfig.dateClass}`}>
          {zoomLevel === 1 ? '—' : 'Sin registro'}
        </span>
      );
    }

    const { week, entry } = latest;
    return (
      <div className="space-y-0.5 min-w-0">
        <div className="flex items-center gap-1 flex-wrap">
          {entry.minIcons && entry.minIcons.length > 0 && (
            <span className="inline-flex items-center gap-0.5 shrink-0">
              {entry.minIcons.map((iconId) => {
                const opt = ENTRY_ICON_MAP.get(iconId);
                if (!opt) return null;
                const IconComp = opt.Icon;
                return (
                  <span key={iconId} title={`Mín: ${opt.label}`} aria-label={`Mín: ${opt.label}`}>
                    <IconComp
                      className={`${zoomConfig.entryIconClass} ${opt.colorClass}`}
                      aria-hidden="true"
                    />
                  </span>
                );
              })}
            </span>
          )}

          <span className={`font-mono tabular-nums text-slate-900 leading-none ${zoomConfig.weightValueClass}`}>
            {formatWeightRangeValues(entry.minWeightKg, entry.maxWeightKg)}
          </span>
          <span className={`text-slate-500 leading-none ${zoomConfig.weightUnitClass}`}>kg</span>

          {entry.icons && entry.icons.length > 0 && (
            <span className="inline-flex items-center gap-0.5 shrink-0">
              {entry.icons.map((iconId) => {
                const opt = ENTRY_ICON_MAP.get(iconId);
                if (!opt) return null;
                const IconComp = opt.Icon;
                return (
                  <span key={iconId} title={opt.label} aria-label={opt.label}>
                    <IconComp
                      className={`${zoomConfig.entryIconClass} ${opt.colorClass}`}
                      aria-hidden="true"
                    />
                  </span>
                );
              })}
            </span>
          )}
        </div>

        {zoomConfig.showDate && (
          <div className={`font-mono text-slate-400 leading-none pt-0.5 ${zoomConfig.dateClass}`}>
            {formatShortDate(week.startDate)}
          </div>
        )}
      </div>
    );
  };

  const activeCategoryStyle =
    categoryFilter === 'All' ? null : getCategoryTagStyle(categoryFilter);

  return (
    <section id="grid" aria-labelledby="matrix-heading" className="space-y-4">
      <h1 id="matrix-heading" className="sr-only">
        Exercises & Weights
      </h1>

      <div className="flex items-start justify-between gap-4 px-0.5">
        <div className="flex flex-col gap-2 pt-0.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <span>Exercises</span>
            <span className="font-normal text-slate-400">· {filteredExercises.length}</span>
          </div>

          <div
            className="inline-flex items-center gap-1 text-slate-500 -ml-1.5"
            role="group"
            aria-label="Tamaño de tarjetas"
          >
            <button
              type="button"
              disabled={zoomLevel <= 1}
              onClick={() => updateZoom((zoomLevel - 1) as CardZoomLevel)}
              aria-label="Achicar tarjetas"
              title="Achicar tarjetas"
              className="min-w-[34px] min-h-[34px] sm:min-w-[30px] sm:min-h-[30px] flex items-center justify-center rounded-lg hover:bg-slate-200/70 hover:text-slate-900 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" aria-hidden="true" />
            </button>

            <input
              type="range"
              min={1}
              max={5}
              step={1}
              value={zoomLevel}
              onChange={(e) => updateZoom(Number(e.target.value) as CardZoomLevel)}
              aria-label="Escala de tarjetas"
              className="w-16 sm:w-24 accent-slate-800 cursor-pointer h-1.5"
            />

            <button
              type="button"
              disabled={zoomLevel >= 5}
              onClick={() => updateZoom((zoomLevel + 1) as CardZoomLevel)}
              aria-label="Agrandar tarjetas"
              title="Agrandar tarjetas"
              className="min-w-[34px] min-h-[34px] sm:min-w-[30px] sm:min-h-[30px] flex items-center justify-center rounded-lg hover:bg-slate-200/70 hover:text-slate-900 disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div
          className="flex flex-col items-end gap-1.5 shrink-0"
          data-filter-menu-root
        >
          <div className="relative">
            <button
              type="button"
              onClick={() =>
                setOpenFilterMenu((prev) => (prev === 'category' ? null : 'category'))
              }
              aria-haspopup="menu"
              aria-expanded={openFilterMenu === 'category'}
              aria-label="Filtrar por tipo de ejercicio"
              className={`w-[128px] inline-flex items-center justify-between gap-2 px-3 py-1.5 min-h-[34px] rounded-xl text-xs font-medium shadow-[0_1px_6px_rgba(15,23,42,0.06)] transition-colors cursor-pointer ${
                activeCategoryStyle
                  ? `${activeCategoryStyle.bgClass} ${activeCategoryStyle.textClass}`
                  : 'bg-white text-slate-800 hover:bg-slate-50'
              }`}
            >
              <span className="truncate">{categoryFilter}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
                  openFilterMenu === 'category' ? 'rotate-180' : ''
                } ${activeCategoryStyle ? activeCategoryStyle.mutedTextClass : 'text-slate-400'}`}
                aria-hidden="true"
              />
            </button>

            {openFilterMenu === 'category' && (
              <div
                role="menu"
                aria-label="Tipo de ejercicio"
                className="absolute right-0 top-full mt-1 w-40 bg-white border border-slate-200 rounded-xl shadow-lg py-1 z-40"
              >
                {CATEGORY_FILTERS.map((cat) => {
                  const active = categoryFilter === cat;
                  const catStyle = cat === 'All' ? null : getCategoryTagStyle(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onChangeCategoryFilter(cat);
                        setOpenFilterMenu(null);
                      }}
                      className={`w-full px-3 py-2 text-left text-xs font-medium flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        active
                          ? 'bg-slate-100 text-slate-900'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        {catStyle ? (
                          <span
                            className={`w-2.5 h-2.5 rounded-full shrink-0 ${catStyle.bgClass}`}
                            aria-hidden="true"
                          />
                        ) : (
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0 border border-slate-300 bg-white"
                            aria-hidden="true"
                          />
                        )}
                        <span className="truncate">{cat}</span>
                      </span>
                      {active && (
                        <Check className="w-3.5 h-3.5 text-slate-900 shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() =>
                setOpenFilterMenu((prev) => (prev === 'day' ? null : 'day'))
              }
              aria-haspopup="menu"
              aria-expanded={openFilterMenu === 'day'}
              aria-label="Filtrar por día de la semana"
              className={`w-[128px] inline-flex items-center justify-between gap-2 px-3 py-1.5 min-h-[34px] rounded-xl text-xs font-medium shadow-[0_1px_6px_rgba(15,23,42,0.06)] transition-colors cursor-pointer ${
                dayFilter !== 'All'
                  ? 'bg-slate-900 text-white hover:bg-slate-800'
                  : 'bg-white text-slate-800 hover:bg-slate-50'
              }`}
            >
              <span className="truncate">
                {dayFilter === 'All' ? 'Any day' : WEEKDAY_LABELS[dayFilter]}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
                  openFilterMenu === 'day' ? 'rotate-180' : ''
                } ${dayFilter !== 'All' ? 'text-white/75' : 'text-slate-400'}`}
                aria-hidden="true"
              />
            </button>

            {openFilterMenu === 'day' && (
              <div
                role="menu"
                aria-label="Día de la semana"
                className="absolute right-0 top-full mt-1 w-40 bg-white border border-slate-200 rounded-xl shadow-lg py-1 z-40"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onChangeDayFilter('All');
                    setOpenFilterMenu(null);
                  }}
                  className={`w-full px-3 py-2 text-left text-xs font-medium flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                    dayFilter === 'All'
                      ? 'bg-slate-100 text-slate-900'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span>Any day</span>
                  {dayFilter === 'All' && (
                    <Check className="w-3.5 h-3.5 text-slate-900 shrink-0" aria-hidden="true" />
                  )}
                </button>

                <div className="my-1 border-t border-slate-100" />

                {WEEKDAY_CODES.map((dayCode) => {
                  const active = dayFilter === dayCode;
                  return (
                    <button
                      key={dayCode}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onChangeDayFilter(dayCode);
                        setOpenFilterMenu(null);
                      }}
                      className={`w-full px-3 py-1.5 text-left text-xs font-medium flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        active
                          ? 'bg-slate-100 text-slate-900'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold shrink-0">
                          {dayCode}
                        </span>
                        <span className="truncate">{WEEKDAY_LABELS[dayCode]}</span>
                      </span>
                      {active && (
                        <Check className="w-3.5 h-3.5 text-slate-900 shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {filteredExercises.length === 0 ? (
        <div className="bg-white rounded-3xl shadow-[0_2px_14px_rgba(15,23,42,0.06)] p-10 text-center">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            {exercises.length === 0
              ? 'No exercises in this sheet yet'
              : 'No matching exercises'}
          </h2>
          <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
            {exercises.length === 0
              ? 'Add your core lifts to start tracking min–max weights week by week.'
              : 'Try changing the exercise type or day filter.'}
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenAddExercise}
              className="px-4 py-2 min-h-[40px] rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors cursor-pointer"
            >
              + New
            </button>
            {exercises.length > 0 && hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  onChangeCategoryFilter('All');
                  onChangeDayFilter('All');
                }}
                className="px-4 py-2 min-h-[40px] rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>
      ) : (
        <div
          ref={gridRef}
          className={`grid ${zoomConfig.gridClass} transition-all duration-150 ease-out`}
        >
          <button
            type="button"
            onClick={onOpenAddExercise}
            className={`bg-slate-200/70 hover:bg-slate-200/95 border border-dashed border-slate-300 text-slate-700 hover:text-slate-900 flex flex-col justify-between text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${zoomConfig.newCardClass}`}
          >
            <div className="flex items-center justify-between w-full">
              <span
                className={`bg-white/80 text-slate-600 flex items-center justify-center shrink-0 ${zoomConfig.iconTileClass}`}
              >
                <Plus className={zoomConfig.iconClass} aria-hidden="true" />
              </span>
            </div>
            <div className="mt-auto">
              <span className={`font-display block ${zoomConfig.titleClass}`}>
                New
              </span>
              {zoomConfig.showEquipment && (
                <span className={`block text-slate-500 mt-0.5 ${zoomConfig.metaClass}`}>
                  Add exercise
                </span>
              )}
            </div>
          </button>

          {filteredExercises.map((ex) => {
            const isExpanded = expandedSet.has(ex.id);
            const alternatives = alternativesByParent.get(ex.id) ?? [];
            const catStyle = getCategoryTagStyle(ex.category);
            const displayDay = displayDayByExerciseId.get(ex.id);

            return (
              <React.Fragment key={ex.id}>
                <article
                  className={`relative bg-white flex flex-col h-full shadow-[0_2px_14px_rgba(15,23,42,0.06)] hover:shadow-[0_8px_24px_rgba(15,23,42,0.10)] hover:-translate-y-0.5 transition-[transform,box-shadow] duration-150 ease-out ${zoomConfig.cardClass}`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectExercise(ex.id)}
                    aria-label={`Ver pesos de ${ex.name}`}
                    className={`absolute inset-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                      zoomLevel <= 2 ? 'rounded-2xl' : 'rounded-3xl'
                    }`}
                  />

                  <div className="relative z-10 pointer-events-none flex items-start justify-between gap-2">
                    <span
                      title={ex.category}
                      className={`inline-flex items-center justify-center shrink-0 ${zoomConfig.iconTileClass} ${catStyle.softIconBgClass} ${catStyle.softIconTextClass}`}
                    >
                      <CategoryIcon category={ex.category} className={zoomConfig.iconClass} />
                    </span>

                    {displayDay && (
                      <span
                        aria-label={`Día de último registro: ${displayDay}`}
                        className={`inline-flex items-center justify-center rounded-full bg-slate-100 text-slate-700 font-semibold leading-none shrink-0 ${zoomConfig.dayBadgeClass}`}
                      >
                        {displayDay}
                      </span>
                    )}
                  </div>

                  <div className="relative z-10 pointer-events-none flex-1 min-w-0">
                    <h2 className={`font-display text-slate-900 break-words ${zoomConfig.titleClass}`}>
                      {ex.name}
                    </h2>

                    {zoomConfig.showEquipment && (
                      <div className={`mt-1 flex items-center gap-1.5 text-slate-500 min-w-0 ${zoomConfig.metaClass}`}>
                        <span className="truncate">{ex.equipment}</span>
                        {ex.notes && ex.notes.length > 0 && (
                          <span
                            title={ex.notes.join(' · ')}
                            aria-label={`Notes: ${ex.notes.join(' · ')}`}
                            className="text-slate-400 shrink-0"
                          >
                            <NoteBubbleIcon className="w-3 h-3" />
                          </span>
                        )}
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
                            className="pointer-events-auto relative z-20 inline-flex items-center justify-center p-1 -m-0.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 shrink-0"
                          >
                            <AlternativeIcon className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="relative z-10 pointer-events-none mt-auto pt-3 flex items-end justify-between gap-2">
                    {renderCardWeightSummary(ex.id)}
                    {!zoomConfig.showEquipment && alternatives.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onToggleExpandExercise(ex.id)}
                        aria-expanded={isExpanded}
                        aria-label={
                          isExpanded
                            ? `Ocultar alternativas de ${ex.name}`
                            : `Ver alternativas de ${ex.name}`
                        }
                        className="pointer-events-auto relative z-20 inline-flex items-center justify-center p-1 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer shrink-0"
                      >
                        <AlternativeIcon className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </article>

                {isExpanded && (
                  <div className="col-span-full rounded-3xl bg-slate-200/50 p-3 sm:p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 px-1">
                      <span className="text-xs font-medium text-slate-600 truncate">
                        Alternativas · {ex.name}
                      </span>
                    </div>

                    <div className={`grid ${zoomConfig.gridClass}`}>
                      {alternatives.map((alt) => {
                        const isMenuOpen = openAltMenuId === alt.id;
                        const altStyle = getCategoryTagStyle(alt.category);
                        const altDisplayDay = displayDayByExerciseId.get(alt.id);

                        return (
                          <article
                            key={alt.id}
                            className={`relative bg-white flex flex-col h-full shadow-[0_2px_12px_rgba(15,23,42,0.05)] hover:shadow-[0_6px_18px_rgba(15,23,42,0.09)] transition-shadow ${zoomConfig.cardClass}`}
                          >
                            <button
                              type="button"
                              onClick={() => onSelectExercise(alt.id)}
                              aria-label={`Ver pesos de ${alt.name}`}
                              className={`absolute inset-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                                zoomLevel <= 2 ? 'rounded-2xl' : 'rounded-3xl'
                              }`}
                            />

                            <div className={`relative z-10 pointer-events-none flex items-start justify-between ${zoomLevel === 1 ? 'gap-1' : 'gap-2'}`}>
                              <span
                                title={alt.category}
                                className={`inline-flex items-center justify-center shrink-0 ${zoomConfig.iconTileClass} ${altStyle.softIconBgClass} ${altStyle.softIconTextClass}`}
                              >
                                <CategoryIcon category={alt.category} className={zoomConfig.iconClass} />
                              </span>

                              <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                                {altDisplayDay && (
                                  <span
                                    aria-label={`Día de último registro: ${altDisplayDay}`}
                                    className={`inline-flex items-center justify-center rounded-full bg-slate-100 text-slate-700 font-semibold leading-none shrink-0 ${zoomConfig.dayBadgeClass}`}
                                  >
                                    {altDisplayDay}
                                  </span>
                                )}

                                <div data-alt-menu-root className="relative pointer-events-auto">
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
                                    className={`${zoomLevel === 1 ? 'w-6 h-6' : 'w-7 h-7'} flex items-center justify-center rounded-full text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer`}
                                  >
                                    <MoreVertical className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>

                                  {isMenuOpen && (
                                    <div
                                      role="menu"
                                      aria-label={`Acciones para ${alt.name}`}
                                      className="absolute right-0 top-full mt-1 w-48 bg-white border border-slate-200 rounded-xl shadow-lg py-1 z-40"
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
                            </div>

                            <div className="relative z-10 pointer-events-none flex-1 min-w-0">
                              <h3 className={`font-display text-slate-900 break-words ${zoomConfig.titleClass}`}>
                                {alt.name}
                              </h3>
                              {zoomConfig.showEquipment && (
                                <div className={`mt-1 flex items-center gap-1.5 text-slate-500 min-w-0 ${zoomConfig.metaClass}`}>
                                  <span className="truncate">{alt.equipment}</span>
                                  {alt.notes && alt.notes.length > 0 && (
                                    <NoteBubbleIcon className="w-3 h-3 text-slate-400 shrink-0" />
                                  )}
                                </div>
                              )}
                            </div>

                            <div className="relative z-10 pointer-events-none mt-auto pt-3">
                              {renderCardWeightSummary(alt.id)}
                            </div>
                          </article>
                        );
                      })}

                      <button
                        type="button"
                        onClick={() => onOpenAddAlternative(ex)}
                        className={`border border-dashed border-slate-300 bg-white/70 hover:bg-white text-slate-600 hover:text-slate-900 flex flex-col items-start justify-between text-left transition-colors cursor-pointer ${zoomConfig.newCardClass}`}
                      >
                        <span
                          className={`bg-slate-100 text-slate-600 flex items-center justify-center shrink-0 ${zoomConfig.iconTileClass}`}
                        >
                          <Plus className={zoomConfig.iconClass} aria-hidden="true" />
                        </span>
                        <span className={`font-display block ${zoomConfig.titleClass}`}>
                          Nueva alternativa
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      )}
    </section>
  );
}
