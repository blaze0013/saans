import { useState } from 'react';
import { Check, Copy, Printer, Share2, Users } from 'lucide-react';
import type { AirQualityBundle, HouseholdProfile, IndoorConfig } from '../types/saans';
import { computeCommunityBlockImpact } from '../engine/community';
import { getAqiBand } from '../engine/aqi';

interface BlockBriefProps {
  profile: HouseholdProfile;
  airData: AirQualityBundle;
  twinConfig: IndoorConfig;
}

function formatHour12(isoLocal: string, addHours = 0): string {
  const part = isoLocal.split('T')[1];
  if (!part) return isoLocal;
  const hour = (Number(part.slice(0, 2)) + addHours) % 24;
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:00 ${suffix}`;
}

export function BlockBrief({ profile, airData, twinConfig }: BlockBriefProps) {
  const [householdCount, setHouseholdCount] = useState<number>(50);
  const [audience, setAudience] = useState<'society' | 'school'>('society');
  const [copied, setCopied] = useState(false);

  const impact = computeCommunityBlockImpact(
    profile,
    airData.hourly,
    householdCount,
    twinConfig
  );
  const aqiBand = getAqiBand(airData.current.usAqi);

  const bestSpan = impact.bestWindow
    ? `${formatHour12(impact.bestWindow.startTime)} – ${formatHour12(
        impact.bestWindow.endTime,
        1
      )} (${impact.bestWindow.avgPm25} µg/m³)`
    : 'Mid-afternoon dip';

  const worstSpan = impact.worstWindow
    ? `${formatHour12(impact.worstWindow.startTime)} – ${formatHour12(
        impact.worstWindow.endTime,
        1
      )} (${impact.worstWindow.avgPm25} µg/m³)`
    : 'Late evening peak';

  const whatsappText = [
    `*Saans ${audience === 'society' ? 'Housing Society' : 'School Community'} Air Brief — ${airData.location.name}*`,
    `Current Air: US AQI ${airData.current.usAqi} (${aqiBand.label}) · PM2.5 ${airData.current.pm25} µg/m³`,
    ``,
    `✅ *Best 2h outdoor window:* ${bestSpan}`,
    `⚠️ *Worst 2h smog peak:* ${worstSpan}`,
    ``,
    `*3 Collective Actions Today:*`,
    ...impact.collectiveActions.map((a, idx) => `${idx + 1}. ${a.action}`),
    ``,
    `🌱 *Impact if ${impact.householdCountN} households follow together:*`,
    `• *${impact.totalSavedUg.toLocaleString()} µg/day* less PM2.5 inhaled`,
    `• ~*${impact.totalCigarettesSaved.toLocaleString()}* cigarette-equivalents avoided (${impact.cigaretteLabel})`,
    ``,
    `_Educational tool only — not medical advice._`,
    `_Made with Saans_`,
  ].join('\n');

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(whatsappText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section
      aria-labelledby="block-brief-heading"
      className="card card-interactive space-y-4 border-ink/10 p-5 sm:p-6 print-sheet"
    >
      {/* Controls (hidden when printing) */}
      <div className="no-print flex flex-wrap items-start justify-between gap-3 border-b border-ink/10 pb-4">
        <div>
          <div className="eyebrow flex items-center gap-2 font-semibold text-olive">
            <Users className="h-4 w-4" aria-hidden="true" />
            <span>Community Mode · Block Brief</span>
          </div>
          <h1 id="block-brief-heading" className="mt-1 text-lg font-bold text-ink sm:text-xl">
            Shareable Notice for Your Society or School
          </h1>
          <p className="mt-0.5 text-xs text-ink/75">
            Scale collective clean-air savings across households and share via WhatsApp or print.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1.5 rounded-full bg-lime-400 px-4 py-2 text-xs font-semibold text-on-lime shadow-sm transition hover:brightness-95"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copied ? 'Copied WhatsApp Brief' : 'Copy WhatsApp Brief'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-full border border-ink bg-surface px-4 py-2 text-xs font-semibold text-ink transition hover:bg-sky-100/50"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Print 1-Page Summary
          </button>
        </div>
      </div>

      {/* Audience & N Households controls (hidden on print) */}
      <div className="no-print grid grid-cols-1 gap-4 rounded-xl border border-ink/10 bg-page p-4 sm:grid-cols-2 sm:items-center">
        <div className="space-y-1.5">
          <span className="block text-xs font-semibold text-ink/80">Brief format</span>
          <div className="inline-flex rounded-full border border-ink/20 bg-surface p-1">
            <button
              type="button"
              onClick={() => setAudience('society')}
              aria-pressed={audience === 'society'}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                audience === 'society' ? 'bg-lime-400 text-on-lime' : 'text-ink/75'
              }`}
            >
              Housing Society
            </button>
            <button
              type="button"
              onClick={() => setAudience('school')}
              aria-pressed={audience === 'school'}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                audience === 'school' ? 'bg-lime-400 text-on-lime' : 'text-ink/75'
              }`}
            >
              School Notice
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="community-n-slider" className="font-semibold text-ink/80">
              Participating households (N)
            </label>
            <span className="font-mono font-bold tabular-nums text-ink">
              {impact.householdCountN} households
            </span>
          </div>
          <input
            id="community-n-slider"
            type="range"
            min={5}
            max={500}
            step={5}
            value={householdCount}
            onChange={(e) => setHouseholdCount(Number(e.target.value))}
            className="w-full accent-olive"
          />
        </div>
      </div>

      {/* Printable One-Page Summary Content */}
      <div className="rounded-xl border border-ink/15 bg-surface p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink/10 pb-3">
          <div>
            <p className="eyebrow font-semibold text-olive">
              {audience === 'society' ? 'Housing Society Air Advisory' : 'School Air-Safe Notice'}
            </p>
            <h2 className="text-base font-bold text-ink">
              {airData.location.name} · US AQI {airData.current.usAqi} ({aqiBand.label})
            </h2>
          </div>
          <span className="font-mono text-xs text-ink/70">
            PM2.5 {airData.current.pm25} µg/m³ · {airData.source}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-olive/30 bg-lime-100/70 p-3.5">
            <p className="eyebrow font-semibold text-ink">
              Best 2-Hour Window
            </p>
            <p className="mt-1 text-sm font-bold text-ink">{bestSpan}</p>
          </div>
          <div className="rounded-xl border border-terracotta/50 bg-surface p-3.5">
            <p className="eyebrow font-semibold text-terracotta">
              Worst 2-Hour Smog Peak
            </p>
            <p className="mt-1 text-sm font-bold text-ink">{worstSpan}</p>
          </div>
        </div>

        <div>
          <h3 className="eyebrow font-bold text-ink/75">
            3 Collective Actions for Today
          </h3>
          <ol className="mt-2 space-y-2 text-xs text-ink list-decimal pl-4">
            {impact.collectiveActions.map((act) => (
              <li key={act.id} className="leading-relaxed">
                <strong>{act.action}</strong>{' '}
                <span className="font-mono text-ink/70">
                  (saves {act.savedUg} µg/day per household)
                </span>
              </li>
            ))}
          </ol>
        </div>

        <div className="rounded-xl border border-sky-300/60 bg-sky-100/60 p-4">
          <p className="text-xs font-semibold text-ink">
            Combined Impact if {impact.householdCountN} Households Participate
          </p>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-x-5 gap-y-1">
            <p className="text-2xl font-extrabold tabular-nums text-ink">
              {impact.totalSavedUg.toLocaleString()}{' '}
              <span className="font-mono text-xs font-semibold">µg PM2.5 saved/day</span>
            </p>
            <p className="text-xs font-medium text-ink/85 tabular-nums">
              ~<strong>{impact.totalCigarettesSaved.toLocaleString()}</strong> cigarette-equivalents
              avoided <span className="font-mono">({impact.cigaretteLabel})</span>
            </p>
          </div>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-ink/10 pt-3 text-[11px] text-ink/70">
          <span>Educational guidance only — not medical advice.</span>
          <span className="font-mono font-semibold text-ink">Made with Saans</span>
        </footer>
      </div>

      {/* WhatsApp Preview */}
      <details className="no-print rounded-xl border border-ink/10 bg-page px-4 py-3 text-xs">
        <summary className="flex items-center gap-2 font-semibold text-ink cursor-pointer">
          <Share2 className="h-3.5 w-3.5 text-olive" aria-hidden="true" />
          Preview WhatsApp message text
        </summary>
        <pre className="mt-3 whitespace-pre-wrap font-sans text-xs leading-relaxed text-ink/85">
          {whatsappText}
        </pre>
      </details>
    </section>
  );
}
