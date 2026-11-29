import type {
  CommunityBlockImpact,
  DailyBreathLog,
  EngineRecommendation,
  HouseholdProfile,
  HourlyAirPoint,
  IndoorConfig,
  WeeklyBreathSummary,
} from '../types/saans';
import { findBestAndWorst2HourWindows } from './aqi';
import { CIGARETTE_HEURISTIC_LABEL, DEFAULT_HEPA_CADR_M3_PER_HR } from './constants';
import {
  computeCigaretteEquivalent,
  computeHouseholdExposure,
  type ExposureSimulationOptions,
} from './exposure';
import { buildDefaultIndoorConfig, extractHourFromIso } from './indoorModel';
import { evaluateAllRecommendations } from './recommendations';

function applyActionIdsToOptions(
  actionIds: string[],
  household: HouseholdProfile,
  hourly: HourlyAirPoint[],
  baseIndoor: IndoorConfig
): ExposureSimulationOptions {
  const indoor: IndoorConfig = { ...baseIndoor };
  let commuteModeOverride = household.commuteMode;
  let outdoorHours: [number, number] | undefined;
  let maskFiltrationOnCommuteAndOutdoor = false;

  for (const id of actionIds) {
    switch (id) {
      case 'close-windows-peak':
        indoor.windowState = 'closed';
        break;
      case 'run-hepa-purifier':
        indoor.purifierOn = true;
        indoor.purifierCadr = Math.max(indoor.purifierCadr, DEFAULT_HEPA_CADR_M3_PER_HR);
        break;
      case 'diy-box-fan':
        indoor.diyBoxFanOn = true;
        break;
      case 'use-chimney-exhaust':
        indoor.hasChimneyOrExhaust = true;
        break;
      case 'switch-induction':
        indoor.cookingFuel = 'induction';
        break;
      case 'stop-incense-coil':
        indoor.incenseOrCoilOn = false;
        break;
      case 'shift-outdoor-best-window': {
        const { best } = findBestAndWorst2HourWindows(hourly);
        if (best) {
          outdoorHours = [
            extractHourFromIso(best.startTime, 14),
            extractHourFromIso(best.endTime, 15),
          ];
        }
        break;
      }
      case 'cleaner-commute-mode':
        if (
          commuteModeOverride === 'two-wheeler' ||
          commuteModeOverride === 'walk' ||
          commuteModeOverride === 'bike'
        ) {
          commuteModeOverride = 'bus';
        }
        break;
      case 'wear-n95-commute':
        maskFiltrationOnCommuteAndOutdoor = true;
        break;
      default:
        break;
    }
  }

  return {
    indoorConfig: indoor,
    commuteModeOverride,
    outdoorHours,
    maskFiltrationOnCommuteAndOutdoor,
  };
}

export function computeCombinedActionSavingsUg(
  actionIds: string[],
  household: HouseholdProfile,
  hourly: HourlyAirPoint[],
  baseIndoor?: IndoorConfig
): number {
  if (actionIds.length === 0) return 0;
  const indoor = baseIndoor ?? buildDefaultIndoorConfig(household.home);
  const before = computeHouseholdExposure(household, hourly, { indoorConfig: indoor });
  const combinedOpts = applyActionIdsToOptions(actionIds, household, hourly, indoor);
  const after = computeHouseholdExposure(household, hourly, combinedOpts);
  return Number(Math.max(0, before.totalDoseUg - after.totalDoseUg).toFixed(2));
}

export function computeCommunityBlockImpact(
  household: HouseholdProfile,
  hourly: HourlyAirPoint[],
  householdCountN: number,
  baseIndoor?: IndoorConfig
): CommunityBlockImpact {
  const safeN = Math.max(1, Math.round(householdCountN));
  const { best, worst } = findBestAndWorst2HourWindows(hourly);
  const indoor = baseIndoor ?? buildDefaultIndoorConfig(household.home);
  const recs = evaluateAllRecommendations(household, hourly, indoor);
  const positive = recs.filter((r) => r.savedUg > 0);
  const collectiveActions: EngineRecommendation[] = (positive.length > 0 ? positive : recs).slice(
    0,
    3
  );

  const perHouseholdSavedUg = computeCombinedActionSavingsUg(
    collectiveActions.map((a) => a.id),
    household,
    hourly,
    indoor
  );

  const totalSavedUg = Number((perHouseholdSavedUg * safeN).toFixed(1));
  const cig = computeCigaretteEquivalent(totalSavedUg);

  return {
    householdCountN: safeN,
    bestWindow: best,
    worstWindow: worst,
    collectiveActions,
    perHouseholdSavedUg,
    totalSavedUg,
    totalCigarettesSaved: cig.value,
    cigaretteLabel: CIGARETTE_HEURISTIC_LABEL,
  };
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yyyy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatShortDay(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
}

export function computeWeeklyBreathSummary(
  logs: DailyBreathLog[],
  todayKey: string
): WeeklyBreathSummary {
  const logMap = new Map<string, DailyBreathLog>();
  for (const entry of logs) {
    logMap.set(entry.date, entry);
  }

  const days: WeeklyBreathSummary['days'] = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const key = shiftDateKey(todayKey, offset);
    const entry = logMap.get(key);
    days.push({
      date: key,
      shortDay: formatShortDay(key),
      savedUg: entry ? Number(entry.savedUg.toFixed(1)) : 0,
      actionsCount: entry ? entry.completedActionIds.length : 0,
    });
  }

  const weeklySavedUg = Number(days.reduce((sum, d) => sum + d.savedUg, 0).toFixed(1));
  const cig = computeCigaretteEquivalent(weeklySavedUg);

  // Streak: count consecutive days with at least 1 action ending today (or yesterday if today is not yet logged)
  let streak = 0;
  let cursor = todayKey;
  const todayEntry = logMap.get(todayKey);
  if (!todayEntry || todayEntry.completedActionIds.length === 0) {
    cursor = shiftDateKey(todayKey, -1);
  }

  while (true) {
    const entry = logMap.get(cursor);
    if (entry && entry.completedActionIds.length > 0 && entry.savedUg > 0) {
      streak += 1;
      cursor = shiftDateKey(cursor, -1);
    } else {
      break;
    }
  }

  return {
    weeklySavedUg,
    weeklyCigarettesSaved: cig.value,
    cigaretteLabel: CIGARETTE_HEURISTIC_LABEL,
    currentStreakDays: streak,
    days,
  };
}
