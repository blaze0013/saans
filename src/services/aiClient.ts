import type {
  AirQualityBundle,
  AskMessage,
  EngineRecommendation,
  GeneratedDailyPlan,
  HouseholdExposure,
  HouseholdProfile,
} from '../types/saans';
import {
  buildDeterministicFallbackPlan,
  buildPlanRequestPayload,
} from '../prompts/dailyPlanPrompt';
import { buildAskContext, buildFallbackAskAnswer } from '../prompts/askSaansPrompt';

export interface PlanFetchResult {
  plan: GeneratedDailyPlan;
  source: 'gemini' | 'fallback';
  model?: string;
  notice?: string;
}

export interface AskFetchResult {
  answer: string;
  source: 'gemini' | 'fallback';
  model?: string;
}

export async function generateDailyPlan(
  profile: HouseholdProfile,
  airData: AirQualityBundle,
  exposure: HouseholdExposure,
  recommendations: EngineRecommendation[],
  demoMode: boolean
): Promise<PlanFetchResult> {
  if (demoMode) {
    return {
      plan: buildDeterministicFallbackPlan(profile, airData, recommendations),
      source: 'fallback',
      notice: 'Demo Mode active — showing deterministic local plan.',
    };
  }

  const payload = buildPlanRequestPayload(profile, airData, exposure, recommendations);

  try {
    const res = await fetch('/api/plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as { error?: string };
      return {
        plan: buildDeterministicFallbackPlan(profile, airData, recommendations),
        source: 'fallback',
        notice:
          errBody.error ??
          'Gemini proxy unavailable — showing deterministic engine plan fallback.',
      };
    }

    const data = (await res.json()) as {
      plan: GeneratedDailyPlan;
      model: string;
    };

    return {
      plan: data.plan,
      source: 'gemini',
      model: data.model,
    };
  } catch {
    return {
      plan: buildDeterministicFallbackPlan(profile, airData, recommendations),
      source: 'fallback',
      notice: 'Could not reach /api/plan — showing deterministic engine plan fallback.',
    };
  }
}

export async function askSaansAssistant(
  question: string,
  history: AskMessage[],
  profile: HouseholdProfile,
  airData: AirQualityBundle,
  exposure: HouseholdExposure,
  recommendations: EngineRecommendation[],
  demoMode: boolean
): Promise<AskFetchResult> {
  if (demoMode) {
    return {
      answer: buildFallbackAskAnswer(question, profile, airData, exposure, recommendations),
      source: 'fallback',
    };
  }

  const context = buildAskContext(profile, airData, exposure, recommendations);

  try {
    const res = await fetch('/api/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question,
        history: history.map((m) => ({ role: m.role, text: m.text })),
        context,
      }),
    });

    if (!res.ok) {
      return {
        answer: buildFallbackAskAnswer(question, profile, airData, exposure, recommendations),
        source: 'fallback',
      };
    }

    const data = (await res.json()) as { answer: string; model: string };
    return {
      answer: data.answer,
      source: 'gemini',
      model: data.model,
    };
  } catch {
    return {
      answer: buildFallbackAskAnswer(question, profile, airData, exposure, recommendations),
      source: 'fallback',
    };
  }
}
