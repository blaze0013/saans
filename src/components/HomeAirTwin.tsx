import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Flame, Fan, Home, RotateCcw, ShieldCheck, Sparkles, Wind } from 'lucide-react';
import type { AirQualityBundle, HouseholdProfile, IndoorConfig, WindowHabit } from '../types/saans';
import { DEFAULT_HEPA_CADR_M3_PER_HR, DIY_BOX_FAN_CADR_M3_PER_HR } from '../engine/constants';
import { computeTwinComparison } from '../engine/exposure';
import {
  buildDefaultIndoorConfig,
  computeEffectiveCadrM3PerHr,
  simulate24hIndoorSeries,
} from '../engine/indoorModel';
import { getTopHomeHacks } from '../engine/recommendations';

interface HomeAirTwinProps {
  profile: HouseholdProfile;
  airData: AirQualityBundle;
  twinConfig: IndoorConfig;
  onChangeTwin: (next: IndoorConfig) => void;
}

const WINDOW_CHOICES: Array<{ value: WindowHabit; label: string; ach: string }> = [
  { value: 'closed', label: 'Closed', ach: '0.3 ACH' },
  { value: 'cracked', label: 'Cracked', ach: '1.0 ACH' },
  { value: 'open', label: 'Open', ach: '3.0 ACH' },
];

export function HomeAirTwin({ profile, airData, twinConfig, onChangeTwin }: HomeAirTwinProps) {
  const baselineConfig = buildDefaultIndoorConfig(profile.home);
  const series = simulate24hIndoorSeries(airData.hourly, twinConfig);
  const comparison = computeTwinComparison(profile, airData.hourly, twinConfig);
  const topHacks = getTopHomeHacks(profile, airData.hourly, baselineConfig, 3);
  const effectiveCadr = computeEffectiveCadrM3PerHr(twinConfig);

  const chartData = series.map((pt) => ({
    ...pt,
    label: pt.time.slice(11, 16),
  }));

  const isBaseline =
    comparison.pm25DeltaUgM3 === 0 && comparison.deltaDoseUg === 0;
  const isImproved = comparison.deltaDoseUg < 0;

  return (
    <div className="space-y-5">
      {/* Header + What Changed Delta Badge */}
      <section className="card border-ink/10 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="eyebrow flex items-center gap-2 font-semibold text-olive">
              <Home className="h-4 w-4" aria-hidden="true" />
              <span>Home Air Twin · Mass-Balance Simulator</span>
            </div>
            <h1 className="mt-1 text-lg font-bold text-ink sm:text-xl">
              Simulate your indoor air over the next 24 hours
            </h1>
            <p className="mt-1 text-xs text-ink/75">
              Adjust windows, filtration, cooking exhaust, and incense to see how indoor PM2.5 and
              your family&apos;s breathing dose respond.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onChangeTwin(baselineConfig)}
            className="inline-flex items-center gap-1.5 rounded-full border border-ink bg-surface px-4 py-2 text-xs font-semibold text-ink transition hover:bg-sky-100/50"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset to home baseline
          </button>
        </div>

        {/* What Changed Delta Badge */}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div
            aria-live="polite"
            className={`inline-flex flex-wrap items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold ${
              isBaseline
                ? 'border-ink/15 bg-sky-100 text-ink'
                : isImproved
                  ? 'border-olive/40 bg-lime-100 text-ink'
                  : 'border-terracotta bg-surface text-ink'
            }`}
          >
            <span className="eyebrow text-[10px] text-ink/75">What changed</span>
            {isBaseline ? (
              <span>Matches your current home baseline ({comparison.twinAvgIndoorPm25} µg/m³ avg indoor)</span>
            ) : (
              <span>
                {comparison.pm25DeltaUgM3 > 0 ? '+' : ''}
                {comparison.pm25DeltaUgM3} µg/m³ avg indoor ·{' '}
                {comparison.deltaDoseUg > 0 ? '+' : ''}
                {comparison.deltaDoseUg} µg/day ({comparison.deltaPercent > 0 ? '+' : ''}
                {comparison.deltaPercent}%)
              </span>
            )}
          </div>

          <span className="rounded-full bg-sky-100 px-3.5 py-2 font-mono text-xs font-medium text-ink">
            24h avg indoor: <strong>{comparison.twinAvgIndoorPm25} µg/m³</strong> · Active CADR:{' '}
            <strong>{effectiveCadr} m³/hr</strong>
          </span>
        </div>
      </section>

      {/* Controls + Live Chart */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Controls Panel */}
        <section
          aria-label="Room controls"
          className="card space-y-4 border-ink/10 p-5 lg:col-span-5"
        >
          <h2 className="text-sm font-bold text-ink">Room Controls</h2>

          {/* Window State */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-ink/80">Window state</span>
            <div className="grid grid-cols-3 gap-2">
              {WINDOW_CHOICES.map((w) => (
                <button
                  key={w.value}
                  type="button"
                  onClick={() => onChangeTwin({ ...twinConfig, windowState: w.value })}
                  aria-pressed={twinConfig.windowState === w.value}
                  className={`rounded-full border px-2.5 py-2 text-center transition ${
                    twinConfig.windowState === w.value
                      ? 'border-lime-400 bg-lime-400 text-on-lime'
                      : 'border-ink/25 bg-surface text-ink hover:bg-sky-100/40'
                  }`}
                >
                  <div className="text-xs font-semibold">{w.label}</div>
                  <div className="font-mono text-[10px] opacity-80">{w.ach}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Purifier On/Off + CADR */}
          <div className="space-y-2.5 rounded-xl border border-ink/10 bg-page p-3.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="twin-purifier-toggle"
                className="flex items-center gap-2 text-xs font-semibold text-ink cursor-pointer"
              >
                <Wind className="h-4 w-4 text-sky-500" aria-hidden="true" />
                HEPA Air Purifier
              </label>
              <input
                id="twin-purifier-toggle"
                type="checkbox"
                checked={twinConfig.purifierOn}
                onChange={(e) => {
                  const checked = e.target.checked;
                  onChangeTwin({
                    ...twinConfig,
                    purifierOn: checked,
                    purifierCadr:
                      checked && twinConfig.purifierCadr === 0
                        ? DEFAULT_HEPA_CADR_M3_PER_HR
                        : twinConfig.purifierCadr,
                  });
                }}
                className="h-4 w-4 rounded border-ink/30 text-olive accent-olive focus:ring-lime-400"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px] text-ink/75 mb-1">
                <label htmlFor="twin-cadr-slider">Purifier CADR</label>
                <span className="font-mono font-semibold tabular-nums">
                  {twinConfig.purifierOn ? `${twinConfig.purifierCadr} m³/hr` : 'Off (0 m³/hr)'}
                </span>
              </div>
              <input
                id="twin-cadr-slider"
                type="range"
                min={50}
                max={500}
                step={25}
                disabled={!twinConfig.purifierOn}
                value={twinConfig.purifierCadr || DEFAULT_HEPA_CADR_M3_PER_HR}
                onChange={(e) =>
                  onChangeTwin({
                    ...twinConfig,
                    purifierCadr: Number(e.target.value),
                  })
                }
                className="w-full accent-olive disabled:opacity-40"
              />
            </div>
          </div>

          {/* DIY Box-Fan Filter */}
          <label
            htmlFor="twin-boxfan-toggle"
            className="flex items-center justify-between gap-3 rounded-xl border border-ink/10 bg-page p-3.5 cursor-pointer"
          >
            <div className="flex items-start gap-2.5">
              <Fan className="mt-0.5 h-4 w-4 text-sky-500 shrink-0" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold text-ink">DIY Box-Fan Filter (MERV-13)</p>
                <p className="font-mono text-[11px] text-ink/70">Adds {DIY_BOX_FAN_CADR_M3_PER_HR} m³/hr CADR</p>
              </div>
            </div>
            <input
              id="twin-boxfan-toggle"
              type="checkbox"
              checked={twinConfig.diyBoxFanOn}
              onChange={(e) => onChangeTwin({ ...twinConfig, diyBoxFanOn: e.target.checked })}
              className="h-4 w-4 rounded border-ink/30 text-olive accent-olive focus:ring-lime-400"
            />
          </label>

          {/* Chimney / Exhaust */}
          <label
            htmlFor="twin-exhaust-toggle"
            className="flex items-center justify-between gap-3 rounded-xl border border-ink/10 bg-page p-3.5 cursor-pointer"
          >
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 text-olive shrink-0" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold text-ink">
                  Cooking with Chimney / Exhaust
                </p>
                <p className="text-[11px] text-ink/70">
                  Cuts cooking indoor spike ({twinConfig.cookingFuel.replace('_', '/')})
                </p>
              </div>
            </div>
            <input
              id="twin-exhaust-toggle"
              type="checkbox"
              checked={twinConfig.hasChimneyOrExhaust}
              onChange={(e) =>
                onChangeTwin({ ...twinConfig, hasChimneyOrExhaust: e.target.checked })
              }
              className="h-4 w-4 rounded border-ink/30 text-olive accent-olive focus:ring-lime-400"
            />
          </label>

          {/* Incense or Coil */}
          <label
            htmlFor="twin-incense-toggle"
            className="flex items-center justify-between gap-3 rounded-xl border border-ink/10 bg-page p-3.5 cursor-pointer"
          >
            <div className="flex items-start gap-2.5">
              <Flame className="mt-0.5 h-4 w-4 text-terracotta shrink-0" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold text-ink">Incense / Mosquito Coil On</p>
                <p className="text-[11px] text-ink/70">Adds evening indoor combustion peak</p>
              </div>
            </div>
            <input
              id="twin-incense-toggle"
              type="checkbox"
              checked={twinConfig.incenseOrCoilOn}
              onChange={(e) => onChangeTwin({ ...twinConfig, incenseOrCoilOn: e.target.checked })}
              className="h-4 w-4 rounded border-ink/30 text-olive accent-olive focus:ring-lime-400"
            />
          </label>
        </section>

        {/* Live 24h Indoor vs Outdoor Chart */}
        <section
          aria-labelledby="twin-chart-heading"
          className="card flex flex-col justify-between border-ink/10 p-5 lg:col-span-7"
        >
          <div className="mb-3">
            <h2 id="twin-chart-heading" className="text-base font-bold text-ink">
              24-Hour Indoor vs. Outdoor PM2.5
            </h2>
            <p className="text-xs text-ink/75">
              Outdoor air ({airData.location.name}) compared with modeled indoor concentration (µg/m³).
            </p>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#C7E4F1" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#0A2A23' }} interval={3} />
                <YAxis tick={{ fontSize: 11, fill: '#0A2A23' }} />
                <Tooltip
                  formatter={(value: number, name: string) => [
                    `${value} µg/m³`,
                    name === 'indoorPm25' ? 'Indoor (Twin)' : 'Outdoor',
                  ]}
                />
                <Legend
                  formatter={(val) =>
                    val === 'indoorPm25' ? 'Indoor PM2.5 (Twin)' : 'Outdoor PM2.5'
                  }
                />
                <Line
                  type="monotone"
                  dataKey="outdoorPm25"
                  stroke="#4F88A7"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="indoorPm25"
                  stroke="#5A6B2A"
                  strokeWidth={2.5}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <p className="mt-3 font-mono text-[11px] text-ink/70">
            Model uses P = 0.8 penetration, k = 0.3/hr deposition, and {profile.home.rooms * 36} m³
            estimated home volume across {profile.home.rooms} rooms.
          </p>
        </section>
      </div>

      {/* Top 3 Highest-Impact Home Hacks */}
      <section
        aria-labelledby="top-hacks-heading"
        className="card border-ink/10 p-5 sm:p-6"
      >
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-olive" aria-hidden="true" />
          <h2 id="top-hacks-heading" className="text-base font-bold text-ink">
            Top 3 Highest-Impact Hacks for Your Home
          </h2>
        </div>
        <p className="mt-1 text-xs text-ink/75">
          Ranked deterministically by total household µg/day saved compared with your baseline home.
        </p>

        {topHacks.length === 0 ? (
          <p className="mt-3 rounded-xl bg-lime-100 px-4 py-3 text-xs font-medium text-ink">
            Your home baseline already uses the cleanest indoor settings available in this model.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
            {topHacks.map((hack, idx) => (
              <article
                key={hack.id}
                className="card card-interactive flex flex-col justify-between border-ink/10 bg-page p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-lime-400 text-xs font-bold text-on-lime">
                      {idx + 1}
                    </span>
                    <span className="rounded-full bg-sky-100 px-2.5 py-0.5 font-mono text-xs font-bold text-ink">
                      -{hack.savedPercent}% ({hack.savedUg} µg)
                    </span>
                  </div>
                  <p className="mt-2.5 text-sm font-semibold text-ink">{hack.action}</p>
                </div>
                <p className="mt-3 font-mono text-xs text-ink/75 tabular-nums">
                  Household dose: {hack.doseBeforeUg} µg → <strong>{hack.doseAfterUg} µg</strong>
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
