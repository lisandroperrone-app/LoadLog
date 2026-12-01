import { useMemo, useState } from 'react';
import { Exercise, WeekColumn, WeeklyEntry } from '../types/tracker';
import {
  formatDeltaKg,
  formatNumber,
  formatShortDate,
  formatWeightKg,
  formatWeightRangeKg,
  roundToQuarterKg,
} from '../utils/weight';

interface ExerciseProgressionGraphProps {
  exercise: Exercise;
  weeks: WeekColumn[];
  entries: WeeklyEntry[];
  onClickWeek?: (weekId: string) => void;
  compact?: boolean;
  statsMode?: 'full' | 'modal';
  surfaceTone?: 'light' | 'dark';
}

export function ExerciseProgressionGraph({
  exercise,
  weeks,
  entries,
  onClickWeek,
  compact = false,
  statsMode = 'full',
  surfaceTone = 'light',
}: ExerciseProgressionGraphProps) {
  const isDark = surfaceTone === 'dark';
  const maxStroke = isDark ? '#FDBA74' : '#EA580C';
  const minStroke = isDark ? 'rgba(255, 255, 255, 0.78)' : '#64748B';
  const gridStroke = isDark ? 'rgba(255, 255, 255, 0.16)' : '#E2E8F0';
  const guideStroke = isDark ? 'rgba(255, 255, 255, 0.35)' : '#CBD5E1';
  const pointFillDefault = isDark ? '#0F172A' : '#FFFFFF';
  const [hoveredWeekId, setHoveredWeekId] = useState<string | null>(null);

  const {
    entryByWeek,
    chartWeeks,
    points,
    allTimeBestMaxKg,
    peakPoint,
    totalMaxGainKg,
    latestPoint,
  } = useMemo(() => {
    const map = new Map<string, WeeklyEntry>();
    for (const e of entries) {
      if (e.exerciseId === exercise.id) {
        map.set(e.weekId, e);
      }
    }

    let lastLoggedWeekIdx = -1;
    weeks.forEach((wk, idx) => {
      if (map.has(wk.id)) {
        lastLoggedWeekIdx = idx;
      }
    });

    const slicedWeeks = weeks.slice(
      0,
      Math.max(lastLoggedWeekIdx + 1, Math.min(weeks.length, 8))
    );

    const pts = slicedWeeks
      .map((week, idx) => {
        const entry = map.get(week.id);
        if (!entry) return null;
        return {
          week,
          weekIdx: idx,
          entry,
          minVal: roundToQuarterKg(entry.minWeightKg),
          maxVal: roundToQuarterKg(entry.maxWeightKg),
        };
      })
      .filter((p): p is NonNullable<typeof p> => p !== null);

    let bestMax = 0;
    let bestPt: (typeof pts)[number] | null = null;
    for (const p of pts) {
      if (p.entry.maxWeightKg >= bestMax) {
        bestMax = p.entry.maxWeightKg;
        bestPt = p;
      }
    }
    const firstPt = pts[0];
    const lastPt = pts[pts.length - 1];
    const gainKg =
      firstPt && lastPt ? lastPt.entry.maxWeightKg - firstPt.entry.maxWeightKg : 0;

    return {
      entryByWeek: map,
      chartWeeks: slicedWeeks,
      points: pts,
      allTimeBestMaxKg: bestMax,
      peakPoint: bestPt,
      totalMaxGainKg: gainKg,
      latestPoint: lastPt ?? null,
    };
  }, [exercise.id, weeks, entries]);

  const activePoint =
    (hoveredWeekId ? points.find((p) => p.week.id === hoveredWeekId) : null) ??
    latestPoint ??
    null;

  const width = Math.max(compact ? 640 : 820, chartWeeks.length * (compact ? 76 : 88));
  const height = compact ? 230 : 270;
  const padLeft = 52;
  const padRight = 24;
  const padTop = 22;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const allValues = points.flatMap((p) => [p.minVal, p.maxVal]);
  const rawMin = allValues.length > 0 ? Math.min(...allValues) : 0;
  const rawMax = allValues.length > 0 ? Math.max(...allValues) : 100;
  const spread = Math.max(rawMax - rawMin, 10);
  const minY = Math.max(0, Math.floor((rawMin - spread * 0.2) / 5) * 5);
  const maxY = Math.ceil((rawMax + spread * 0.18) / 5) * 5;
  const yRange = Math.max(maxY - minY, 5);

  const xForWeekIdx = (weekIdx: number) => {
    if (chartWeeks.length <= 1) return padLeft + plotW / 2;
    return padLeft + (weekIdx / (chartWeeks.length - 1)) * plotW;
  };

  const yForValue = (v: number) => {
    return padTop + plotH - ((v - minY) / yRange) * plotH;
  };

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => minY + yRange * t);

  const maxPolyline = points
    .map((p) => `${xForWeekIdx(p.weekIdx).toFixed(1)},${yForValue(p.maxVal).toFixed(1)}`)
    .join(' ');

  const minPolyline = points
    .map((p) => `${xForWeekIdx(p.weekIdx).toFixed(1)},${yForValue(p.minVal).toFixed(1)}`)
    .join(' ');

  const bandPath =
    points.length >= 2
      ? `M ${points
          .map((p) => `${xForWeekIdx(p.weekIdx).toFixed(1)} ${yForValue(p.maxVal).toFixed(1)}`)
          .join(' L ')} L ${[...points]
          .reverse()
          .map((p) => `${xForWeekIdx(p.weekIdx).toFixed(1)} ${yForValue(p.minVal).toFixed(1)}`)
          .join(' L ')} Z`
      : '';

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-4 px-1">
        {statsMode === 'modal' ? (
          <div className="flex flex-wrap items-center gap-6 text-sm">
            <div>
              <span className={`text-xs block ${isDark ? 'text-white/75' : 'text-slate-500'}`}>
                Peak Max
              </span>
              <span
                className={`font-mono tabular-nums font-semibold ${
                  isDark ? 'text-white' : 'text-slate-900'
                }`}
              >
                {peakPoint ? (
                  <>
                    {formatWeightKg(peakPoint.entry.maxWeightKg)}
                    <span
                      className={`text-xs font-normal ml-1.5 ${
                        isDark ? 'text-white/75' : 'text-slate-500'
                      }`}
                    >
                      · {formatShortDate(peakPoint.week.startDate)}
                    </span>
                  </>
                ) : (
                  '—'
                )}
              </span>
            </div>
            <div>
              <span className={`text-xs block ${isDark ? 'text-white/75' : 'text-slate-500'}`}>
                Last Max
              </span>
              <span
                className={`font-mono tabular-nums font-semibold ${
                  isDark ? 'text-amber-300' : 'text-orange-600'
                }`}
              >
                {latestPoint ? formatWeightKg(latestPoint.entry.maxWeightKg) : '—'}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-6 text-sm">
            <div>
              <span className={`text-xs block ${isDark ? 'text-white/75' : 'text-slate-500'}`}>
                Peak Max
              </span>
              <span
                className={`font-mono tabular-nums font-semibold ${
                  isDark ? 'text-white' : 'text-slate-900'
                }`}
              >
                {allTimeBestMaxKg > 0 ? formatWeightKg(allTimeBestMaxKg) : '—'}
              </span>
            </div>
            <div>
              <span className={`text-xs block ${isDark ? 'text-white/75' : 'text-slate-500'}`}>
                Max Change
              </span>
              <span
                className={`font-mono tabular-nums font-semibold ${
                  totalMaxGainKg > 0.01
                    ? isDark
                      ? 'text-emerald-300'
                      : 'text-emerald-700'
                    : totalMaxGainKg < -0.01
                    ? isDark
                      ? 'text-amber-300'
                      : 'text-amber-700'
                    : isDark
                    ? 'text-white'
                    : 'text-slate-900'
                }`}
              >
                {points.length >= 2 ? `${formatDeltaKg(totalMaxGainKg)} kg` : '—'}
              </span>
            </div>
            <div>
              <span className={`text-xs block ${isDark ? 'text-white/75' : 'text-slate-500'}`}>
                {activePoint ? formatShortDate(activePoint.week.startDate) : 'Selected Week'}
              </span>
              <span
                className={`font-mono tabular-nums font-semibold ${
                  isDark ? 'text-amber-300' : 'text-orange-600'
                }`}
              >
                {activePoint
                  ? formatWeightRangeKg(
                      activePoint.entry.minWeightKg,
                      activePoint.entry.maxWeightKg
                    )
                  : 'No logs'}
              </span>
            </div>
          </div>
        )}

        <div className={`flex items-center gap-4 text-xs ${isDark ? 'text-white/80' : 'text-slate-500'}`}>
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`w-3 h-0.5 inline-block ${isDark ? 'bg-amber-300' : 'bg-orange-600'}`}
              aria-hidden="true"
            />
            <span>Max (kg)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`w-3 h-0.5 border-t-2 border-dashed inline-block ${
                isDark ? 'border-white/80' : 'border-slate-500'
              }`}
              aria-hidden="true"
            />
            <span>Min (kg)</span>
          </span>
        </div>
      </div>

      {points.length === 0 ? (
        <div
          className={`py-8 px-4 text-center border border-dashed rounded-xl ${
            isDark
              ? 'border-white/25 bg-black/10'
              : 'border-slate-300/70 bg-black/5'
          }`}
        >
          <p className={`text-sm ${isDark ? 'text-white/85' : 'text-slate-700'}`}>
            No weekly entries recorded for {exercise.name} yet.
          </p>
          {onClickWeek && weeks[0] && (
            <button
              type="button"
              onClick={() => onClickWeek(weeks[0].id)}
              className={`mt-3 px-4 py-2 min-h-[38px] rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                isDark
                  ? 'bg-white text-slate-900 hover:bg-white/90'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              Log First Week
            </button>
          )}
        </div>
      ) : (
        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full min-w-[500px] h-auto select-none"
            role="img"
            aria-label={`${exercise.name} week-by-week minimum and maximum weight progression chart`}
          >
            {yTicks.map((tick, i) => {
              const y = yForValue(tick);
              return (
                <g key={i}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={width - padRight}
                    y2={y}
                    stroke={gridStroke}
                    strokeDasharray={i === 0 ? undefined : '4 4'}
                    strokeWidth={1}
                  />
                  <text
                    x={padLeft - 10}
                    y={y + 4}
                    textAnchor="end"
                    className={`text-[11px] font-mono tabular-nums ${
                      isDark ? 'fill-white/75' : 'fill-slate-600'
                    }`}
                  >
                    {formatNumber(Math.round(tick * 10) / 10)}
                  </text>
                </g>
              );
            })}

            {chartWeeks.map((wk, idx) => {
              const x = xForWeekIdx(idx);
              const hasData = entryByWeek.has(wk.id);
              return (
                <text
                  key={wk.id}
                  x={x}
                  y={height - 12}
                  textAnchor="middle"
                  className={`text-[11px] font-mono ${
                    hasData
                      ? isDark
                        ? 'fill-white font-medium'
                        : 'fill-slate-800 font-medium'
                      : isDark
                      ? 'fill-white/55'
                      : 'fill-slate-500'
                  }`}
                >
                  {formatShortDate(wk.startDate)}
                </text>
              );
            })}

            {bandPath && (
              <path
                d={bandPath}
                fill={maxStroke}
                fillOpacity={isDark ? 0.16 : 0.1}
              />
            )}

            {points.length >= 2 && (
              <>
                <polyline
                  fill="none"
                  stroke={minStroke}
                  strokeWidth={1.75}
                  strokeDasharray="4 4"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={minPolyline}
                />
                <polyline
                  fill="none"
                  stroke={maxStroke}
                  strokeWidth={2.5}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={maxPolyline}
                />
              </>
            )}

            {points.map((pt) => {
              const cx = xForWeekIdx(pt.weekIdx);
              const cyMax = yForValue(pt.maxVal);
              const cyMin = yForValue(pt.minVal);
              const isFocused = activePoint?.week.id === pt.week.id;
              const isPR =
                allTimeBestMaxKg > 0 && pt.entry.maxWeightKg >= allTimeBestMaxKg - 0.01;

              return (
                <g key={pt.week.id}>
                  {isFocused && (
                    <line
                      x1={cx}
                      y1={padTop}
                      x2={cx}
                      y2={padTop + plotH}
                      stroke={guideStroke}
                      strokeDasharray="3 3"
                      strokeWidth={1}
                    />
                  )}
                  <line
                    x1={cx}
                    y1={cyMin}
                    x2={cx}
                    y2={cyMax}
                    stroke={isFocused ? maxStroke : guideStroke}
                    strokeWidth={isFocused ? 2 : 1.5}
                  />
                  <circle
                    cx={cx}
                    cy={cyMin}
                    r={isFocused ? 4 : 3}
                    fill={pointFillDefault}
                    stroke={minStroke}
                    strokeWidth={2}
                  />
                  {isPR && (
                    <circle
                      cx={cx}
                      cy={cyMax}
                      r={8}
                      fill="none"
                      stroke={maxStroke}
                      strokeOpacity={0.45}
                      strokeWidth={2}
                    />
                  )}
                  <circle
                    cx={cx}
                    cy={cyMax}
                    r={isFocused ? 5.5 : 4}
                    fill={isFocused ? maxStroke : pointFillDefault}
                    stroke={maxStroke}
                    strokeWidth={2.5}
                  />
                  <circle
                    cx={cx}
                    cy={(cyMax + cyMin) / 2}
                    r={22}
                    fill="transparent"
                    className={onClickWeek ? 'cursor-pointer' : 'cursor-default'}
                    onMouseEnter={() => setHoveredWeekId(pt.week.id)}
                    onClick={() => onClickWeek?.(pt.week.id)}
                  />
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
}
