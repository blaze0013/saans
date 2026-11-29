import type {
  AirQualityBundle,
  EngineRecommendation,
  HouseholdExposure,
  HouseholdProfile,
} from '../types/saans';
import { findBestAndWorst2HourWindows } from '../engine/aqi';

export interface AskContextPayload {
  profile: HouseholdProfile;
  currentAir: AirQualityBundle['current'];
  bestWindow: ReturnType<typeof findBestAndWorst2HourWindows>['best'];
  worstWindow: ReturnType<typeof findBestAndWorst2HourWindows>['worst'];
  baselineExposure: {
    totalDoseUg: number;
    avgMemberDoseUg: number;
    totalCigaretteEquivalent: number;
    members: Array<{
      name: string;
      ageGroup: string;
      riskWeight: number;
      totalDoseUg: number;
      cigaretteEquivalent: number;
    }>;
  };
  recommendations: EngineRecommendation[];
}

export function buildAskContext(
  profile: HouseholdProfile,
  airData: AirQualityBundle,
  exposure: HouseholdExposure,
  recommendations: EngineRecommendation[]
): AskContextPayload {
  const { best, worst } = findBestAndWorst2HourWindows(airData.hourly);
  return {
    profile,
    currentAir: airData.current,
    bestWindow: best,
    worstWindow: worst,
    baselineExposure: {
      totalDoseUg: exposure.totalDoseUg,
      avgMemberDoseUg: exposure.avgMemberDoseUg,
      totalCigaretteEquivalent: exposure.totalCigaretteEquivalent,
      members: exposure.members.map((m) => ({
        name: m.memberName,
        ageGroup: m.ageGroup,
        riskWeight: m.riskWeight,
        totalDoseUg: m.totalDoseUg,
        cigaretteEquivalent: m.cigaretteEquivalent,
      })),
    },
    recommendations,
  };
}

function formatEndPlusOneHour(isoLocal: string): string {
  const timePart = isoLocal.split('T')[1];
  if (!timePart) return isoLocal;
  const endHour = (Number(timePart.slice(0, 2)) + 1) % 24;
  return `${String(endHour).padStart(2, '0')}:00`;
}

export function buildFallbackAskAnswer(
  question: string,
  profile: HouseholdProfile,
  airData: AirQualityBundle,
  exposure: HouseholdExposure,
  recommendations: EngineRecommendation[]
): string {
  const q = question.toLowerCase();
  const { best, worst } = findBestAndWorst2HourWindows(airData.hourly);
  const top = recommendations[0];

  if (q.includes('symptom') || q.includes('wheez') || q.includes('cough') || q.includes('breath')) {
    return `Current PM2.5 in ${airData.location.name} is ${airData.current.pm25} µg/m³ (US AQI ${airData.current.usAqi}). Saans is an educational tool only—if anyone is experiencing coughing, wheezing, or shortness of breath, please consult a doctor promptly and keep them indoors away from smoke sources.`;
  }

  if (q.includes('outside') || q.includes('play') || q.includes('walk') || q.includes('window')) {
    const bestSpan = best
      ? `${best.startTime.slice(11, 16)}–${formatEndPlusOneHour(best.endTime)} (${best.avgPm25} µg/m³)`
      : 'mid-afternoon';
    const worstSpan = worst
      ? `${worst.startTime.slice(11, 16)}–${formatEndPlusOneHour(worst.endTime)} (${worst.avgPm25} µg/m³)`
      : 'late evening';
    return `For ${profile.location.name}, the cleanest 2-hour window is around ${bestSpan}, while the worst peak is ${worstSpan}. Aim for brief outdoor activity during the cleaner dip and keep windows closed during the peak.`;
  }

  return `Right now in ${airData.location.name}, PM2.5 is ${airData.current.pm25} µg/m³ (US AQI ${airData.current.usAqi}) and your household baseline exposure is ${exposure.totalDoseUg} µg/day (~${exposure.totalCigaretteEquivalent} cigarettes/day, rough heuristic). Your highest-impact step is "${top.action}", saving ${top.savedUg} µg/day (${top.savedPercent}%). Note: this is educational guidance, not medical advice.`;
}
