import type {
  AirQualityBundle,
  DailyPlanStep,
  EngineRecommendation,
  GeneratedDailyPlan,
  HouseholdExposure,
  HouseholdProfile,
} from '../types/saans';
import { findBestAndWorst2HourWindows } from '../engine/aqi';

export interface PlanRequestPayload {
  profile: HouseholdProfile;
  currentAir: AirQualityBundle['current'];
  forecast48hSummary: {
    hoursCount: number;
    minPm25: number;
    maxPm25: number;
    hourly: Array<{ time: string; pm25: number; usAqi: number }>;
  };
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

export function buildPlanRequestPayload(
  profile: HouseholdProfile,
  airData: AirQualityBundle,
  exposure: HouseholdExposure,
  recommendations: EngineRecommendation[]
): PlanRequestPayload {
  const { best, worst } = findBestAndWorst2HourWindows(airData.hourly);
  const horizon48 = airData.hourly.slice(0, 48);
  const pm25Vals = horizon48.map((h) => h.pm25);

  return {
    profile,
    currentAir: airData.current,
    forecast48hSummary: {
      hoursCount: horizon48.length,
      minPm25: pm25Vals.length ? Math.min(...pm25Vals) : 0,
      maxPm25: pm25Vals.length ? Math.max(...pm25Vals) : 0,
      hourly: horizon48.map((h) => ({ time: h.time, pm25: h.pm25, usAqi: h.usAqi })),
    },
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

export function interpolateEnginePlaceholders(
  text: string,
  rec: EngineRecommendation | undefined
): string {
  if (!rec) return text;
  return text
    .replace(/\{\{savedUg\}\}/g, String(rec.savedUg))
    .replace(/\{\{savedPercent\}\}/g, String(rec.savedPercent))
    .replace(/\{\{doseBeforeUg\}\}/g, String(rec.doseBeforeUg))
    .replace(/\{\{doseAfterUg\}\}/g, String(rec.doseAfterUg));
}

function whyToneForMember(
  memberName: string,
  profile: HouseholdProfile,
  rec: EngineRecommendation
): string {
  const matched = profile.members.find((m) => m.name === memberName);
  const isChild = matched?.ageGroup === 'child';

  switch (rec.id) {
    case 'shift-outdoor-best-window':
      return isChild
        ? 'Stepping out when the afternoon sun clears the air lets your lungs breathe easy while you play—cutting family exposure by {{savedPercent}}%.'
        : 'Scheduling walks and errands in the cleanest afternoon dip avoids trapped morning and evening smog, saving {{savedUg}} µg.';
    case 'run-hepa-purifier':
    case 'diy-box-fan':
      return isChild
        ? 'Filtering indoor air works like an invisible shield for your airways while you study and sleep, trimming {{savedPercent}}% of daily particulates.'
        : 'Active indoor filtration continuously removes fine particles trapped indoors, reducing daily household dose by {{savedUg}} µg ({{savedPercent}}%).';
    case 'close-windows-peak':
      return isChild
        ? 'Closing the windows during heavy smog keeps smoky outdoor air out of your bedroom so breathing stays calm.'
        : 'Reducing air exchange during smog peaks cuts outdoor PM2.5 infiltration significantly ({{savedPercent}}% lower dose).';
    case 'use-chimney-exhaust':
    case 'switch-induction':
      return 'Venting or switching away from combustion cooking stops short indoor PM2.5 spikes right where the family gathers, saving {{savedUg}} µg.';
    case 'stop-incense-coil':
      return isChild
        ? 'Skipping smoky coils and incense keeps evening story time fresh and gentle on sensitive lungs.'
        : 'Replacing smoke-emitting incense or coils with electric alternatives removes an avoidable indoor peak ({{savedPercent}}% saved).';
    case 'wear-n95-commute':
    case 'cleaner-commute-mode':
      return 'Roadside traffic concentrates fine exhaust particles; lowering commute inhalation protects active commuters by {{savedUg}} µg/day.';
    default:
      return 'This low-effort change lowers your family exposure by {{savedUg}} µg ({{savedPercent}}%).';
  }
}

export function buildDeterministicFallbackPlan(
  profile: HouseholdProfile,
  airData: AirQualityBundle,
  recommendations: EngineRecommendation[]
): GeneratedDailyPlan {
  const { best } = findBestAndWorst2HourWindows(airData.hourly);
  const positiveRecs = recommendations.filter((r) => r.savedUg > 0);
  const chosen = (positiveRecs.length > 0 ? positiveRecs : recommendations).slice(0, 4);

  const child = profile.members.find((m) => m.ageGroup === 'child');
  const adult = profile.members.find((m) => m.ageGroup === 'adult') ?? profile.members[0];
  const senior = profile.members.find((m) => m.ageGroup === 'senior');

  const timeByRecId: Record<string, string> = {
    'wear-n95-commute': '8:00 AM',
    'cleaner-commute-mode': '8:00 AM',
    'shift-outdoor-best-window': best ? `${best.startTime.slice(11, 16)}` : '2:00 PM',
    'use-chimney-exhaust': '7:00 PM',
    'switch-induction': '7:00 PM',
    'stop-incense-coil': '8:00 PM',
    'close-windows-peak': '9:00 PM',
    'run-hepa-purifier': '9:30 PM',
    'diy-box-fan': '9:30 PM',
  };

  const todayPlan: DailyPlanStep[] = chosen.map((rec, idx) => {
    let targetMember = adult.name;
    if (rec.id === 'shift-outdoor-best-window' && child) {
      targetMember = child.name;
    } else if ((rec.id === 'run-hepa-purifier' || rec.id === 'stop-incense-coil') && senior && idx % 2 === 1) {
      targetMember = senior.name;
    } else if (rec.id === 'close-windows-peak' && child) {
      targetMember = child.name;
    }

    return {
      time: timeByRecId[rec.id] ?? '6:00 PM',
      member: targetMember,
      action: rec.action,
      why: whyToneForMember(targetMember, profile, rec),
      engineActionId: rec.id,
    };
  });

  return {
    todayPlan,
    sustainableAlternatives: [
      'Take metro/bus carpools or time errands inside the cleanest midday window instead of peak-hour two-wheeler rides.',
      'Use induction cooking or lid-on pressure cooking with exhaust ventilation to cut both fuel use and indoor smoke.',
      'Pair a box fan with a MERV-13 filter or electric mosquito vaporizer instead of burning coils or incense indoors.',
    ],
    familyTalkingPoint:
      'Small timing and home tweaks today cut our family’s inhaled PM2.5 by {{savedPercent}}%—saving {{savedUg}} µg on our top step alone.',
  };
}
