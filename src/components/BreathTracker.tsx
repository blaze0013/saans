import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, CheckCircle2, Circle, Flame } from 'lucide-react';
import type {
  AirQualityBundle,
  DailyBreathLog,
  HouseholdProfile,
  IndoorConfig,
} from '../types/saans';
import {
  computeCombinedActionSavingsUg,
  computeWeeklyBreathSummary,
} from '../engine/community';
import { evaluateAllRecommendations } from '../engine/recommendations';

interface BreathTrackerProps {
  profile: HouseholdProfile;
  airData: AirQualityBundle;
  twinConfig: IndoorConfig;
  logs: DailyBreathLog[];
  todayKey: string;
  onUpdateTodayLog: (nextCompletedIds: string[], savedUg: number) => void;
}

export function BreathTracker({
  profile,
  airData,
  twinConfig,
  logs,
  todayKey,
  onUpdateTodayLog,
}: BreathTrackerProps) {
  const recommendations = evaluateAllRecommendations(profile, airData.hourly, twinConfig);
  const checkableActions = recommendations.filter((r) => r.savedUg > 0).slice(0, 4);
  const todayEntry = logs.find((l) => l.date === todayKey);
  const completedIds = todayEntry?.completedActionIds ?? [];
  const summary = computeWeeklyBreathSummary(logs, todayKey);

  function toggleAction(actionId: string) {
    const exists = completedIds.includes(actionId);
    const nextIds = exists
      ? completedIds.filter((id) => id !== actionId)
      : [...completedIds, actionId];
    const nextSavedUg = computeCombinedActionSavingsUg(
      nextIds,
      profile,
      airData.hourly,
      twinConfig
    );
    onUpdateTodayLog(nextIds, nextSavedUg);
  }

  return (
    <section
      aria-labelledby="breath-tracker-heading"
      className="card card-interactive no-print space-y-5 border-ink/10 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ink/10 pb-4">
        <div>
          <div className="eyebrow flex items-center gap-2 font-semibold text-olive">
            <Award className="h-4 w-4" aria-hidden="true" />
            <span>Weekly Breath Saved Tracker</span>
          </div>
          <h2 id="breath-tracker-heading" className="mt-1 text-lg font-bold text-ink">
            Log Today&apos;s Clean-Air Habits &amp; Streak
          </h2>
          <p className="mt-0.5 text-xs text-ink/75">
            Check off steps your household completed today; your weekly progress persists locally.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 bg-lime-100 px-3.5 py-2 text-xs font-bold text-ink">
            <Flame className="h-4 w-4 text-terracotta" aria-hidden="true" />
            <span>{summary.currentStreakDays}-day streak</span>
          </div>
          <div className="rounded-full bg-sky-100 px-3.5 py-2 font-mono text-xs font-bold text-ink tabular-nums">
            {summary.weeklySavedUg.toLocaleString()} µg saved (7d) · ~
            {summary.weeklyCigarettesSaved} cig ({summary.cigaretteLabel})
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Today's Checklist */}
        <div className="space-y-2.5 lg:col-span-6">
          <h3 className="eyebrow font-bold text-ink/75">
            Today&apos;s Check-In ({todayEntry?.savedUg ?? 0}{' '}
            <span className="normal-case">µg</span> saved today)
          </h3>

          {checkableActions.length === 0 ? (
            <p className="rounded-xl bg-page p-3 text-xs text-ink/75">
              All baseline indoor protections are already active today.
            </p>
          ) : (
            <ul className="space-y-2">
              {checkableActions.map((rec) => {
                const checked = completedIds.includes(rec.id);
                return (
                  <li key={rec.id}>
                    <button
                      type="button"
                      onClick={() => toggleAction(rec.id)}
                      aria-pressed={checked}
                      className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition ${
                        checked
                          ? 'border-olive/50 bg-lime-100/70'
                          : 'border-ink/10 bg-page hover:bg-sky-100/40'
                      }`}
                    >
                      {checked ? (
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-olive"
                          aria-hidden="true"
                        />
                      ) : (
                        <Circle
                          className="mt-0.5 h-4 w-4 shrink-0 text-ink/40"
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-ink">{rec.action}</p>
                        <p className="mt-0.5 font-mono text-[11px] text-ink/70 tabular-nums">
                          Individual impact: -{rec.savedPercent}% ({rec.savedUg} µg)
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* 7-Day Bar Chart */}
        <div className="flex flex-col justify-between rounded-xl border border-ink/10 bg-page p-4 lg:col-span-6">
          <div className="mb-2">
            <h3 className="eyebrow font-bold text-ink/75">
              7-Day PM2.5 Dose Saved (<span className="normal-case">µg</span>)
            </h3>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.days} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#C7E4F1" />
                <XAxis dataKey="shortDay" tick={{ fontSize: 11, fill: '#0A2A23' }} />
                <YAxis tick={{ fontSize: 11, fill: '#0A2A23' }} />
                <Tooltip
                  formatter={(value: number) => [`${value} µg saved`, 'Breath Saved']}
                />
                <Bar
                  dataKey="savedUg"
                  fill="#5A6B2A"
                  radius={[6, 6, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </section>
  );
}
