import type {
  EngineRecommendation,
  HouseholdProfile,
  HourlyAirPoint,
  IndoorConfig,
} from '../types/saans';
import { DEFAULT_HEPA_CADR_M3_PER_HR } from './constants';
import { findBestAndWorst2HourWindows } from './aqi';
import { computeHouseholdExposure, type ExposureSimulationOptions } from './exposure';
import { buildDefaultIndoorConfig, extractHourFromIso } from './indoorModel';

function buildDeltaRecommendation(
  id: string,
  action: string,
  category: EngineRecommendation['category'],
  household: HouseholdProfile,
  hourly: HourlyAirPoint[],
  baseOptions: ExposureSimulationOptions,
  nextOptions: ExposureSimulationOptions
): EngineRecommendation {
  const before = computeHouseholdExposure(household, hourly, baseOptions);
  const after = computeHouseholdExposure(household, hourly, nextOptions);

  const doseBeforeUg = before.totalDoseUg;
  const doseAfterUg = after.totalDoseUg;
  const savedUg = Number(Math.max(0, doseBeforeUg - doseAfterUg).toFixed(2));
  const savedPercent =
    doseBeforeUg > 0 ? Number(((savedUg / doseBeforeUg) * 100).toFixed(1)) : 0;

  return {
    id,
    action,
    category,
    doseBeforeUg,
    doseAfterUg,
    savedUg,
    savedPercent,
  };
}

export function recommendCloseWindows(
  household: HouseholdProfile,
  hourly: HourlyAirPoint[],
  baseIndoor?: IndoorConfig
): EngineRecommendation {
  const current = baseIndoor ?? buildDefaultIndoorConfig(household.home);
  return buildDeltaRecommendation(
    'close-windows-peak',
    'Keep windows closed during smog peaks instead of leaving them cracked or open',
    'home',
    household,
    hourly,
    { indoorConfig: current },
    { indoorConfig: { ...current, windowState: 'closed' } }
  );
}

export function recommendHepaPurifier(
  household: HouseholdProfile,
  hourly: HourlyAirPoint[],
  baseIndoor?: IndoorConfig
): EngineRecommendation {
  const current = baseIndoor ?? buildDefaultIndoorConfig(household.home);
  return buildDeltaRecommendation(
    'run-hepa-purifier',
    'Run a HEPA air purifier (250 m³/hr CADR) in shared living/sleeping rooms',
    'home',
    household,
    hourly,
    { indoorConfig: current },
    {
      indoorConfig: {
        ...current,
        purifierOn: true,
        purifierCadr: Math.max(current.purifierCadr, DEFAULT_HEPA_CADR_M3_PER_HR),
      },
    }
  );
}

export function recommendDiyBoxFan(
  household: HouseholdProfile,
  hourly: HourlyAirPoint[],
  baseIndoor?: IndoorConfig
): EngineRecommendation {
  const current = baseIndoor ?? buildDefaultIndoorConfig(household.home);
  return buildDeltaRecommendation(
    'diy-box-fan',
    'Use a DIY box-fan with a MERV-13 filter (180 m³/hr CADR) for low-cost filtration',
    'home',
    household,
    hourly,
    { indoorConfig: current },
    { indoorConfig: { ...current, diyBoxFanOn: true } }
  );
}

export function recommendChimneyOrExhaust(
  household: HouseholdProfile,
  hourly: HourlyAirPoint[],
  baseIndoor?: IndoorConfig
): EngineRecommendation {
  const current = baseIndoor ?? buildDefaultIndoorConfig(household.home);
  return buildDeltaRecommendation(
    'use-chimney-exhaust',
    'Run kitchen chimney or exhaust fan during every cooking session',
    'source',
    household,
    hourly,
    { indoorConfig: current },
    { indoorConfig: { ...current, hasChimneyOrExhaust: true } }
  );
}

export function recommendSwitchInduction(
  household: HouseholdProfile,
  hourly: HourlyAirPoint[],
  baseIndoor?: IndoorConfig
): EngineRecommendation {
  const current = baseIndoor ?? buildDefaultIndoorConfig(household.home);
  return buildDeltaRecommendation(
    'switch-induction',
    'Switch cooking from wood/chulha or LPG to clean induction/electric',
    'source',
    household,
    hourly,
    { indoorConfig: current },
    { indoorConfig: { ...current, cookingFuel: 'induction' } }
  );
}

export function recommendStopIncenseOrCoil(
  household: HouseholdProfile,
  hourly: HourlyAirPoint[],
  baseIndoor?: IndoorConfig
): EngineRecommendation {
  const current = baseIndoor ?? buildDefaultIndoorConfig(household.home);
  return buildDeltaRecommendation(
    'stop-incense-coil',
    'Replace indoor incense sticks or mosquito coils with electric/non-smoke options',
    'source',
    household,
    hourly,
    { indoorConfig: current },
    { indoorConfig: { ...current, incenseOrCoilOn: false } }
  );
}

export function recommendShiftOutdoorToBestWindow(
  household: HouseholdProfile,
  hourly: HourlyAirPoint[],
  baseIndoor?: IndoorConfig
): EngineRecommendation {
  const current = baseIndoor ?? buildDefaultIndoorConfig(household.home);
  const { best } = findBestAndWorst2HourWindows(hourly);
  const bestHours: [number, number] = best
    ? [extractHourFromIso(best.startTime, 14), extractHourFromIso(best.endTime, 15)]
    : [14, 15];

  return buildDeltaRecommendation(
    'shift-outdoor-best-window',
    'Move outdoor walks and play to the cleanest 2-hour afternoon window',
    'timing',
    household,
    hourly,
    { indoorConfig: current, outdoorHours: [16, 17] },
    { indoorConfig: current, outdoorHours: bestHours }
  );
}

export function recommendCleanerCommute(
  household: HouseholdProfile,
  hourly: HourlyAirPoint[],
  baseIndoor?: IndoorConfig
): EngineRecommendation {
  const current = baseIndoor ?? buildDefaultIndoorConfig(household.home);
  const targetMode =
    household.commuteMode === 'two-wheeler' ||
    household.commuteMode === 'walk' ||
    household.commuteMode === 'bike'
      ? 'bus'
      : household.commuteMode;

  return buildDeltaRecommendation(
    'cleaner-commute-mode',
    'Switch open roadside commute to enclosed public bus/metro',
    'commute',
    household,
    hourly,
    { indoorConfig: current },
    { indoorConfig: current, commuteModeOverride: targetMode }
  );
}

export function recommendN95Mask(
  household: HouseholdProfile,
  hourly: HourlyAirPoint[],
  baseIndoor?: IndoorConfig
): EngineRecommendation {
  const current = baseIndoor ?? buildDefaultIndoorConfig(household.home);
  return buildDeltaRecommendation(
    'wear-n95-commute',
    'Wear a well-fitted N95/FFP2 mask during commute and outdoor errands',
    'commute',
    household,
    hourly,
    { indoorConfig: current },
    { indoorConfig: current, maskFiltrationOnCommuteAndOutdoor: true }
  );
}

export function evaluateAllRecommendations(
  household: HouseholdProfile,
  hourly: HourlyAirPoint[],
  baseIndoor?: IndoorConfig
): EngineRecommendation[] {
  const current = baseIndoor ?? buildDefaultIndoorConfig(household.home);

  const all = [
    recommendCloseWindows(household, hourly, current),
    recommendHepaPurifier(household, hourly, current),
    recommendDiyBoxFan(household, hourly, current),
    recommendChimneyOrExhaust(household, hourly, current),
    recommendSwitchInduction(household, hourly, current),
    recommendStopIncenseOrCoil(household, hourly, current),
    recommendShiftOutdoorToBestWindow(household, hourly, current),
    recommendCleanerCommute(household, hourly, current),
    recommendN95Mask(household, hourly, current),
  ];

  return all.sort((a, b) => b.savedUg - a.savedUg);
}

export function getTopHomeHacks(
  household: HouseholdProfile,
  hourly: HourlyAirPoint[],
  baseIndoor?: IndoorConfig,
  limit = 3
): EngineRecommendation[] {
  return evaluateAllRecommendations(household, hourly, baseIndoor)
    .filter((rec) => (rec.category === 'home' || rec.category === 'source') && rec.savedUg > 0)
    .slice(0, limit);
}
