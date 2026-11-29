import { useEffect, useState } from 'react';
import { Clock, Leaf, Loader2, MessageSquareQuote, RefreshCw, Sparkles, User } from 'lucide-react';
import type {
  AirQualityBundle,
  EngineRecommendation,
  GeneratedDailyPlan,
  HouseholdProfile,
  IndoorConfig,
} from '../types/saans';
import { computeHouseholdExposure } from '../engine/exposure';
import { evaluateAllRecommendations } from '../engine/recommendations';
import { interpolateEnginePlaceholders } from '../prompts/dailyPlanPrompt';
import { generateDailyPlan } from '../services/aiClient';

interface AiCoachPanelProps {
  profile: HouseholdProfile;
  airData: AirQualityBundle;
  twinConfig: IndoorConfig;
  demoMode: boolean;
}

export function AiCoachPanel({ profile, airData, twinConfig, demoMode }: AiCoachPanelProps) {
  const exposure = computeHouseholdExposure(profile, airData.hourly, { indoorConfig: twinConfig });
  const recommendations = evaluateAllRecommendations(profile, airData.hourly, twinConfig);
  const recById = new Map<string, EngineRecommendation>(
    recommendations.map((r) => [r.id, r])
  );
  const topRec = recommendations[0];

  const [plan, setPlan] = useState<GeneratedDailyPlan | null>(null);
  const [source, setSource] = useState<'gemini' | 'fallback'>('fallback');
  const [modelName, setModelName] = useState<string | undefined>(undefined);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  async function handleGenerate() {
    setLoading(true);
    const result = await generateDailyPlan(profile, airData, exposure, recommendations, demoMode);
    setPlan(result.plan);
    setSource(result.source);
    setModelName(result.model);
    setNotice(result.notice ?? null);
    setLoading(false);
  }

  useEffect(() => {
    void handleGenerate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demoMode, airData.fetchedAtIso, profile.location.name, profile.members.length]);

  return (
    <section
      aria-labelledby="ai-plan-heading"
      className="card border-ink/10 p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ink/10 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="eyebrow inline-flex items-center gap-1.5 font-semibold text-olive">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Saans Daily Action Plan
            </span>
            <span className="rounded-full bg-sky-100 px-2.5 py-0.5 font-mono text-[11px] font-medium text-ink">
              {source === 'gemini'
                ? `Gemini (${modelName ?? 'live'})`
                : 'Deterministic Engine Plan'}
            </span>
          </div>
          <h1 id="ai-plan-heading" className="mt-1 text-lg font-bold text-ink sm:text-xl">
            Personalized Routine for Today
          </h1>
          <p className="mt-0.5 text-xs text-ink/75">
            Every number below is computed deterministically by the Saans engine; AI only formats
            timing and plain-language explanations.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleGenerate()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-full bg-lime-400 px-4 py-2 text-xs font-semibold text-on-lime shadow-sm transition hover:brightness-95 disabled:opacity-60"
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {loading ? 'Generating...' : 'Refresh Plan'}
        </button>
      </div>

      {notice && (
        <p className="rounded-xl border border-ink/15 bg-page px-3.5 py-2 text-xs text-ink/75">
          {notice}
        </p>
      )}

      {plan && (
        <div className="space-y-5">
          {/* Today's Plan Steps */}
          <div className="space-y-3">
            {plan.todayPlan.map((step, index) => {
              const matchedRec = recById.get(step.engineActionId);
              const renderedAction = interpolateEnginePlaceholders(step.action, matchedRec);
              const renderedWhy = interpolateEnginePlaceholders(step.why, matchedRec);

              return (
                <article
                  key={`${step.engineActionId}-${index}`}
                  className="card card-interactive border-ink/10 bg-page p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1 rounded-full bg-ink px-2.5 py-1 font-mono font-medium text-white">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {step.time}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-ink/15 bg-surface px-2.5 py-1 font-semibold text-ink">
                        <User className="h-3 w-3 text-sky-500" aria-hidden="true" />
                        {step.member}
                      </span>
                    </div>

                    {matchedRec && (
                      <span className="rounded-full bg-sky-100 px-2.5 py-0.5 font-mono text-xs font-bold text-ink tabular-nums">
                        -{matchedRec.savedPercent}% ({matchedRec.savedUg} µg saved)
                      </span>
                    )}
                  </div>

                  <p className="text-sm font-semibold text-ink">{renderedAction}</p>
                  <p className="text-xs leading-relaxed text-ink/80">
                    <strong className="text-ink">Why this matters:</strong> {renderedWhy}
                  </p>

                  {matchedRec && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink/10 pt-2 font-mono text-[11px] text-ink/70 tabular-nums">
                      <span>
                        Engine impact: {matchedRec.doseBeforeUg} µg →{' '}
                        <strong className="text-ink">{matchedRec.doseAfterUg} µg</strong>
                      </span>
                      <code className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] text-ink">
                        {matchedRec.id}
                      </code>
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {/* Sustainable Alternatives & Family Talking Point */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="card card-interactive border-olive/30 bg-lime-100/70 p-4 space-y-2">
              <div className="flex items-center gap-2 text-ink">
                <Leaf className="h-4 w-4 text-olive" aria-hidden="true" />
                <h2 className="text-sm font-bold">Sustainable Alternatives</h2>
              </div>
              <ul className="space-y-1.5 text-xs leading-relaxed text-ink/85 list-disc pl-4">
                {plan.sustainableAlternatives.map((alt, i) => (
                  <li key={i}>{interpolateEnginePlaceholders(alt, topRec)}</li>
                ))}
              </ul>
            </div>

            <div className="card border-sky-300/60 bg-sky-100/60 p-4 space-y-2">
              <div className="flex items-center gap-2 text-ink">
                <MessageSquareQuote className="h-4 w-4 text-sky-500" aria-hidden="true" />
                <h2 className="text-sm font-bold">Family Talking Point</h2>
              </div>
              <p className="text-xs leading-relaxed text-ink/85">
                {interpolateEnginePlaceholders(plan.familyTalkingPoint, topRec)}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
