import { Exercise, WeekColumn, WeeklyEntry } from '../types/tracker';
import { getCategoryTagStyle } from '../utils/categoryColors';
import { ENTRY_ICON_MAP } from '../utils/entryIcons';
import {
  formatDeltaKg,
  formatShortDate,
  formatWeightKg,
} from '../utils/weight';
import { ExerciseProgressionGraph } from './ExerciseProgressionGraph';

interface ProgressionChartProps {
  exercises: Exercise[];
  weeks: WeekColumn[];
  entries: WeeklyEntry[];
  selectedExerciseId: string;
  onSelectExercise: (id: string) => void;
  onEditCell?: (exerciseId: string, weekId: string) => void;
}

export function ProgressionChart({
  exercises,
  weeks,
  entries,
  selectedExerciseId,
  onSelectExercise,
}: ProgressionChartProps) {
  const selectedExercise =
    exercises.find((e) => e.id === selectedExerciseId) ?? exercises[0];

  if (!selectedExercise) {
    return null;
  }

  const catStyle = getCategoryTagStyle(selectedExercise.category);

  const entryByWeek = new Map<string, WeeklyEntry>();
  for (const e of entries) {
    if (e.exerciseId === selectedExercise.id) {
      entryByWeek.set(e.weekId, e);
    }
  }

  const points = weeks
    .map((week) => {
      const entry = entryByWeek.get(week.id);
      if (!entry) return null;
      return { week, entry };
    })
    .filter((p): p is NonNullable<typeof p> => p !== null);

  return (
    <section id="progress" aria-labelledby="progress-heading">
      <div
        className={`rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-xs space-y-4 sm:space-y-5 ${catStyle.bgClass} ${catStyle.borderClass} ${catStyle.textClass}`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2
            id="progress-heading"
            className={`font-display text-xl sm:text-2xl font-bold tracking-tight ${catStyle.textClass}`}
          >
            Exercise Progression
          </h2>

          <div>
            <label htmlFor="progress-exercise-select" className="sr-only">
              Select exercise
            </label>
            <select
              id="progress-exercise-select"
              value={selectedExercise.id}
              onChange={(e) => onSelectExercise(e.target.value)}
              className={`w-full sm:w-auto min-h-[40px] px-3.5 py-2 text-sm font-medium border rounded-xl focus:outline-none ${catStyle.fieldBgClass} ${catStyle.fieldTextClass} ${catStyle.fieldBorderClass}`}
            >
              {exercises.map((ex) => (
                <option key={ex.id} value={ex.id} className="bg-white text-slate-900">
                  {ex.name} ({ex.category})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div
          className={`border rounded-xl overflow-hidden ${catStyle.sectionBgClass} ${catStyle.innerBorderClass}`}
        >
          <div className={`px-4 sm:px-5 py-3.5 border-b ${catStyle.dividerClass}`}>
            <div className={`text-base font-semibold ${catStyle.textClass}`}>
              {selectedExercise.name}
            </div>
            <div className={`text-xs mt-0.5 ${catStyle.mutedTextClass}`}>
              {selectedExercise.equipment}
            </div>
          </div>

          <div className="p-4 sm:p-5">
            <ExerciseProgressionGraph
              exercise={selectedExercise}
              weeks={weeks}
              entries={entries}
              surfaceTone={catStyle.isDark ? 'dark' : 'light'}
            />
          </div>

          {points.length > 0 && (
            <div className={`border-t overflow-x-auto ${catStyle.dividerClass}`}>
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr
                    className={`border-b text-xs font-semibold ${catStyle.sectionHeaderBgClass} ${catStyle.dividerClass} ${catStyle.mutedTextClass}`}
                  >
                    <th className="px-4 py-2.5">Week</th>
                    <th className="px-4 py-2.5 text-right">Min Weight</th>
                    <th className="px-4 py-2.5 text-right">Max Weight</th>
                    <th className="px-4 py-2.5 text-right">vs Prior Max</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${catStyle.sectionDividerClass}`}>
                  {[...points].reverse().map((pt, revIdx, arr) => {
                    const prevPt = arr[revIdx + 1];
                    const deltaMaxKg = prevPt
                      ? pt.entry.maxWeightKg - prevPt.entry.maxWeightKg
                      : null;

                    return (
                      <tr key={pt.week.id} className={catStyle.sectionRowHoverClass}>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <span className={`font-mono font-medium ${catStyle.textClass}`}>
                            {formatShortDate(pt.week.startDate)}
                          </span>
                        </td>
                        <td
                          className={`px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap ${catStyle.mutedTextClass}`}
                        >
                          <span className="inline-flex items-center justify-end gap-1.5">
                            {pt.entry.minIcons && pt.entry.minIcons.length > 0 && (
                              <span className="inline-flex items-center gap-0.5">
                                {pt.entry.minIcons.map((iconId) => {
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
                            <span>{formatWeightKg(pt.entry.minWeightKg)}</span>
                          </span>
                        </td>
                        <td
                          className={`px-4 py-2.5 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${catStyle.textClass}`}
                        >
                          <span className="inline-flex items-center justify-end gap-1.5">
                            <span>{formatWeightKg(pt.entry.maxWeightKg)}</span>
                            {pt.entry.icons && pt.entry.icons.length > 0 && (
                              <span className="inline-flex items-center gap-0.5">
                                {pt.entry.icons.map((iconId) => {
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
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                          {deltaMaxKg === null ? (
                            <span className={catStyle.subduedTextClass}>—</span>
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
                                ? `${formatDeltaKg(deltaMaxKg)} kg`
                                : 'Same'}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
