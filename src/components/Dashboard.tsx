import { useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Asterisk,
  Cigarette,
  Clock,
  Droplets,
  Hexagon,
  Info,
  MapPin,
  RefreshCw,
  SunMedium,
  AlertTriangle,
  Thermometer,
  Wind,
  Users,
} from 'lucide-react';
import type { AirQualityBundle, HouseholdProfile, IndoorConfig } from '../types/saans';
import { findBestAndWorst2HourWindows } from '../engine/aqi';
import { computeHouseholdExposure } from '../engine/exposure';
import { AqiBadge } from './AqiBadge';

interface DashboardProps {
  profile: HouseholdProfile;
  airData: AirQualityBundle | null;
  twinConfig: IndoorConfig;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onEnableDemo: () => void;
  onEditSetup: () => void;
  onOpenTwin: () => void;
}

function formatHourLabel(isoLocal: string): string {
  const parts = isoLocal.split('T');
  if (parts.length < 2) return isoLocal;
  const [datePart, timePart] = parts;
  const hour = timePart.slice(0, 5);
  const day = datePart.slice(5);
  return `${day} ${hour}`;
}

function formatWindowTime(isoLocal: string, addHours = 0): string {
  const parts = isoLocal.split('T');
  if (parts.length < 2) return isoLocal;
  const hourNum = (Number(parts[1].slice(0, 2)) + addHours) % 24;
  const suffix = hourNum >= 12 ? 'PM' : 'AM';
  const h12 = hourNum % 12 === 0 ? 12 : hourNum % 12;
  return `${h12}:00 ${suffix}`;
}

export function Dashboard({
  profile,
  airData,
  twinConfig,
  loading,
  error,
  onRefresh,
  onEnableDemo,
  onEditSetup,
  onOpenTwin,
}: DashboardProps) {
  const [metric, setMetric] = useState<'pm25' | 'usAqi'>('pm25');

  if (loading && !airData) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading air quality data">
        <div className="h-36 animate-pulse rounded-2xl bg-sky-100" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="h-28 animate-pulse rounded-2xl bg-sky-100" />
          <div className="h-28 animate-pulse rounded-2xl bg-sky-100" />
        </div>
        <div className="h-72 animate-pulse rounded-2xl bg-sky-100" />
      </div>
    );
  }

  if (!airData) {
    return (
      <div className="rounded-2xl border border-terracotta bg-lime-100 p-6 text-center space-y-3">
        <p className="text-sm font-semibold text-ink">
          {error ?? 'Air quality data could not be loaded.'}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onRefresh}
            className="rounded-full bg-lime-400 px-5 py-2 text-xs font-semibold text-on-lime hover:brightness-95"
          >
            Retry live fetch
          </button>
          <button
            type="button"
            onClick={onEnableDemo}
            className="rounded-full border border-ink bg-surface px-5 py-2 text-xs font-semibold text-ink hover:bg-sky-100/50"
          >
            Switch to Demo Mode
          </button>
        </div>
      </div>
    );
  }

  const { best, worst } = findBestAndWorst2HourWindows(airData.hourly);
  const householdExposure = computeHouseholdExposure(profile, airData.hourly, {
    indoorConfig: twinConfig,
  });

  const chartData = airData.hourly.slice(0, 48).map((pt) => ({
    ...pt,
    shortLabel: pt.time.slice(11, 16),
    fullLabel: formatHourLabel(pt.time),
  }));

  return (
    <div className="space-y-5">
      {/* Educational disclaimer */}
      <div
        role="note"
        className="card flex items-start gap-2.5 border-terracotta/40 border-l-4 border-l-terracotta px-4 py-2.5 text-xs text-ink"
      >
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" aria-hidden="true" />
        <p>
          <strong>Educational tool only:</strong> Saans estimates air exposure to help plan
          lower-emission daily routines. It is not a medical device—consult a doctor for respiratory
          symptoms.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-terracotta bg-lime-100 px-4 py-2.5 text-xs text-ink"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={onRefresh}
            className="font-semibold underline hover:opacity-80"
          >
            Retry
          </button>
        </div>
      )}

      {/* Sky Gradient Hero + Hills + Haze + Floating ImpactSummary */}
      <div className="relative">
        <section
          aria-labelledby="current-air-heading"
          className="relative overflow-hidden rounded-2xl bg-gradient-to-b from-sky-500 to-sky-300 px-5 pt-6 pb-20 sm:px-7 sm:pt-7 sm:pb-24"
        >
          {/* Haze overlay growing with current PM2.5 */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundColor: '#F6FAFB',
              opacity: Math.min(0.62, Math.max(0.08, airData.current.pm25 / 320)),
            }}
          />

          {/* Layered olive hills silhouette (inline SVG) */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1200 200"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-28 w-full sm:h-36"
          >
            <path
              d="M0,125 C180,70 360,155 560,105 C760,55 980,135 1200,85 L1200,200 L0,200 Z"
              fill="#5A6B2A"
              fillOpacity="0.42"
            />
            <path
              d="M0,150 C220,105 440,175 680,130 C890,90 1050,150 1200,120 L1200,200 L0,200 Z"
              fill="#5A6B2A"
              fillOpacity="0.82"
            />
          </svg>

          {/* 25% ink overlay behind white hero text for contrast */}
          <div className="relative z-10 flex flex-wrap items-start justify-between gap-3 rounded-2xl bg-ink/25 p-4 text-white backdrop-blur-[2px]">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-white">
                <MapPin className="h-3.5 w-3.5 text-lime-400 shrink-0" aria-hidden="true" />
                <span className="truncate font-medium">
                  {airData.location.name}
                  {airData.location.admin1 ? `, ${airData.location.admin1}` : ''}
                  {airData.location.country ? `, ${airData.location.country}` : ''}
                </span>
                {airData.isDemo && (
                  <span className="shrink-0 whitespace-nowrap rounded-full bg-sky-100 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-ink">
                    Demo sample
                  </span>
                )}
              </div>
              <h1 id="current-air-heading" className="text-xl font-bold text-white sm:text-2xl">
                Current Air Quality &amp; 48-Hour Outlook
              </h1>
            </div>

            <div className="flex items-center gap-2 font-mono text-xs text-white/95">
              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {airData.source} ·{' '}
                {new Date(airData.fetchedAtIso).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
              <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                aria-label="Refresh air quality data"
                className="rounded-full border border-ink bg-surface p-1.5 text-ink transition hover:bg-sky-100/60 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>
        </section>

        {/* Floating ImpactSummary card overlapping the hero */}
        <section
          aria-label="Household breathing impact summary"
          className="card relative z-20 mx-2 -mt-12 border-ink/10 p-4 sm:mx-6 sm:p-5"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lime-400 text-on-lime"
              >
                <Asterisk className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-base font-bold leading-snug text-ink sm:text-lg">
                  Household breathing budget across {householdExposure.members.length} members
                  <span className="block text-sm font-medium text-ink/75">
                    Every microgram below comes straight from your 24-hour routine &amp; home twin.
                  </span>
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-2.5 rounded-full bg-sky-100 px-4 py-2 text-ink">
                <Hexagon className="h-5 w-5 shrink-0 text-sky-500" aria-hidden="true" />
                <span className="text-xl font-extrabold tabular-nums">
                  {householdExposure.totalDoseUg}
                </span>
                <span className="font-mono text-xs font-medium text-ink/80">µg/day total</span>
              </div>

              <div className="inline-flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-lime-100 text-ink"
                >
                  <Cigarette className="h-5 w-5" />
                </span>
                <div className="text-xs text-ink">
                  <p className="font-bold tabular-nums">
                    ~{householdExposure.totalCigaretteEquivalent} cig/day
                  </p>
                  <p className="font-mono text-[11px] text-ink/70">
                    ({householdExposure.cigaretteLabel})
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Current Air Quality Breakdown */}
      <section
        aria-label="Current air quality metrics"
        className="card border-ink/10 p-5 sm:p-6"
      >
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <AqiBadge usAqi={airData.current.usAqi} showScale />
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:col-span-5 lg:grid-cols-2">
            <div className="rounded-xl bg-page p-3 border border-ink/10">
              <p className="eyebrow text-ink/70">PM2.5</p>
              <p className="mt-0.5 text-lg font-bold tabular-nums text-ink">
                {airData.current.pm25} <span className="font-mono text-xs font-normal text-ink/70">µg/m³</span>
              </p>
            </div>
            <div className="rounded-xl bg-page p-3 border border-ink/10">
              <p className="eyebrow text-ink/70">PM10</p>
              <p className="mt-0.5 text-lg font-bold tabular-nums text-ink">
                {airData.current.pm10} <span className="font-mono text-xs font-normal text-ink/70">µg/m³</span>
              </p>
            </div>
            <div className="rounded-xl bg-page p-3 border border-ink/10 flex items-center gap-2">
              <Thermometer className="h-4 w-4 text-sky-500 shrink-0" aria-hidden="true" />
              <div>
                <p className="eyebrow text-ink/70">Temp / RH</p>
                <p className="text-sm font-semibold tabular-nums text-ink">
                  {airData.current.temperatureC !== null ? `${airData.current.temperatureC}°C` : '—'}{' '}
                  <span className="text-ink/40">·</span>{' '}
                  <Droplets className="inline h-3 w-3 text-sky-500" aria-hidden="true" />{' '}
                  {airData.current.humidityPct !== null ? `${airData.current.humidityPct}%` : '—'}
                </p>
              </div>
            </div>
            <div className="rounded-xl bg-page p-3 border border-ink/10 flex items-center gap-2">
              <Wind className="h-4 w-4 text-sky-500 shrink-0" aria-hidden="true" />
              <div>
                <p className="eyebrow text-ink/70">Wind</p>
                <p className="text-sm font-semibold tabular-nums text-ink">
                  {airData.current.windSpeedKmh !== null ? `${airData.current.windSpeedKmh} km/h` : '—'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Best and Worst 2-hour windows */}
      <section aria-label="Best and worst outdoor windows" className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="card border-olive/30 bg-lime-100/70 p-4 sm:p-5">
          <div className="flex items-center gap-2 text-ink">
            <SunMedium className="h-5 w-5 shrink-0 text-olive" aria-hidden="true" />
            <h2 className="text-sm font-bold">Best 2-hour window to step outside</h2>
          </div>
          {best ? (
            <div className="mt-2.5">
              <p className="text-xl font-extrabold text-ink">
                {formatWindowTime(best.startTime)} – {formatWindowTime(best.endTime, 1)}
              </p>
              <p className="mt-1 text-xs text-ink/80">
                Lowest hourly PM2.5 avg: <strong className="font-mono">{best.avgPm25} µg/m³</strong>. Ideal for errands,
                walks, or brief ventilation.
              </p>
            </div>
          ) : (
            <p className="mt-2 text-xs text-ink/80">Not enough hourly data.</p>
          )}
        </div>

        <div className="card border-terracotta/50 p-4 sm:p-5">
          <div className="flex items-center gap-2 text-ink">
            <AlertTriangle className="h-5 w-5 shrink-0 text-terracotta" aria-hidden="true" />
            <h2 className="text-sm font-bold">Worst 2-hour smog peak</h2>
          </div>
          {worst ? (
            <div className="mt-2.5">
              <p className="text-xl font-extrabold text-ink">
                {formatWindowTime(worst.startTime)} – {formatWindowTime(worst.endTime, 1)}
              </p>
              <p className="mt-1 text-xs text-ink/80">
                Highest hourly PM2.5 avg: <strong className="font-mono text-terracotta">{worst.avgPm25} µg/m³</strong>. Keep windows
                closed and avoid strenuous outdoor trips.
              </p>
            </div>
          ) : (
            <p className="mt-2 text-xs text-ink/80">Not enough hourly data.</p>
          )}
        </div>
      </section>

      {/* Family Daily Breathing Budget */}
      <section
        aria-labelledby="breathing-budget-heading"
        className="card border-ink/10 p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 id="breathing-budget-heading" className="text-base font-bold text-ink">
              Daily Breathing Budget
            </h2>
            <p className="text-xs text-ink/75">
              Estimated 24h inhaled PM2.5 dose across sleep, commute, work/school, cooking, and
              outdoors.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenTwin}
            className="rounded-full border border-ink bg-surface px-4 py-1.5 text-xs font-semibold text-ink transition hover:bg-sky-100/50"
          >
            Simulate cuts in Home Air Twin →
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {householdExposure.members.map((m) => (
            <article
              key={m.memberId}
              className="card card-interactive border-ink/10 bg-page p-4 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-ink">{m.memberName}</h3>
                <span className="rounded-full bg-sky-100 px-2.5 py-0.5 font-mono text-[11px] font-medium capitalize text-ink">
                  {m.ageGroup} · {m.riskWeight}× risk
                </span>
              </div>
              <p className="text-2xl font-extrabold tabular-nums text-ink">
                {m.totalDoseUg} <span className="font-mono text-xs font-medium text-ink/70">µg/day</span>
              </p>
              <p className="text-xs text-ink/75">
                ~<strong>{m.cigaretteEquivalent}</strong> cigarettes/day{' '}
                <span className="font-mono text-[11px] text-ink/65">({m.cigaretteLabel})</span>
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* 48-hour forecast chart */}
      <section
        aria-labelledby="forecast-chart-heading"
        className="card border-ink/10 p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 id="forecast-chart-heading" className="text-base font-bold text-ink">
              48-Hour Hourly Forecast
            </h2>
            <p className="text-xs text-ink/75">
              Plan school runs, ventilation, and outdoor play around cleaner afternoon dips.
            </p>
          </div>
          <div className="inline-flex rounded-full border border-ink/20 bg-page p-1">
            <button
              type="button"
              onClick={() => setMetric('pm25')}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                metric === 'pm25' ? 'bg-lime-400 text-on-lime shadow-sm' : 'text-ink/75'
              }`}
            >
              PM2.5 (µg/m³)
            </button>
            <button
              type="button"
              onClick={() => setMetric('usAqi')}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                metric === 'usAqi' ? 'bg-lime-400 text-on-lime shadow-sm' : 'text-ink/75'
              }`}
            >
              US AQI
            </button>
          </div>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
              <defs>
                <linearGradient id="saansAirGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#4F88A7" stopOpacity={0.38} />
                  <stop offset="95%" stopColor="#4F88A7" stopOpacity={0.04} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#C7E4F1" />
              <XAxis
                dataKey="shortLabel"
                tick={{ fontSize: 11, fill: '#0A2A23' }}
                interval={6}
                minTickGap={18}
              />
              <YAxis tick={{ fontSize: 11, fill: '#0A2A23' }} />
              <Tooltip
                labelFormatter={(_, payload) =>
                  payload?.[0]?.payload?.fullLabel
                    ? `${payload[0].payload.fullLabel}`
                    : ''
                }
                formatter={(value: number) =>
                  metric === 'pm25' ? [`${value} µg/m³`, 'PM2.5'] : [`${value}`, 'US AQI']
                }
              />
              <Area
                type="monotone"
                dataKey={metric}
                stroke="#4F88A7"
                strokeWidth={2.4}
                fill="url(#saansAirGrad)"
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Household summary strip */}
      <section
        aria-label="Household profile summary"
        className="card flex flex-wrap items-center justify-between gap-3 border-ink/10 px-5 py-4"
      >
        <div className="flex flex-wrap items-center gap-2 text-xs text-ink">
          <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
            <Users className="h-4 w-4 text-sky-500 shrink-0" aria-hidden="true" />
            {profile.members.map((m) => m.name).join(', ')}
          </span>
          <span className="rounded-full bg-sky-100 px-2.5 py-0.5 font-medium text-ink">
            Commute: <strong className="capitalize">{profile.commuteMode}</strong>
          </span>
          <span className="rounded-full bg-sky-100 px-2.5 py-0.5 font-medium text-ink">
            {profile.home.rooms} rooms · windows {profile.home.windowHabit} ·{' '}
            {profile.home.hasPurifier ? 'HEPA purifier' : 'no purifier'}
          </span>
        </div>
        <button
          type="button"
          onClick={onEditSetup}
          className="rounded-full border border-ink bg-surface px-3.5 py-1 text-xs font-semibold text-ink hover:bg-sky-100/50"
        >
          Edit household
        </button>
      </section>
    </div>
  );
}
