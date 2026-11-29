import type { HomeProfile, HourlyAirPoint, HourlyIndoorPoint, IndoorConfig } from '../types/saans';
import {
  ACH_BY_WINDOW_STATE,
  CHIMNEY_EXHAUST_RETENTION,
  COOKING_SOURCE_UG_PER_HR,
  DEFAULT_HEPA_CADR_M3_PER_HR,
  DEFAULT_ROOM_VOLUME_M3,
  DEPOSITION_RATE_K_PER_HR,
  DIY_BOX_FAN_CADR_M3_PER_HR,
  INCENSE_OR_COIL_UG_PER_HR,
  PENETRATION_FACTOR_P,
} from './constants';

export interface MassBalanceParams {
  ach: number;
  sourceUgPerHr: number;
  volumeM3: number;
  cadrM3PerHr: number;
  penetrationP?: number;
  depositionK?: number;
}

export function buildDefaultIndoorConfig(
  home: HomeProfile,
  overrides: Partial<IndoorConfig> = {}
): IndoorConfig {
  return {
    rooms: home.rooms,
    windowState: home.windowHabit,
    purifierOn: home.hasPurifier,
    purifierCadr: home.hasPurifier ? DEFAULT_HEPA_CADR_M3_PER_HR : 0,
    diyBoxFanOn: false,
    cookingFuel: home.cookingFuel,
    hasChimneyOrExhaust: false,
    incenseOrCoilOn: home.usesIncenseOrCoil,
    ...overrides,
  };
}

export function computeHomeVolumeM3(rooms: number): number {
  return Math.max(1, rooms) * DEFAULT_ROOM_VOLUME_M3;
}

export function computeEffectiveCadrM3PerHr(config: IndoorConfig): number {
  const purifier = config.purifierOn ? Math.max(0, config.purifierCadr) : 0;
  const boxFan = config.diyBoxFanOn ? DIY_BOX_FAN_CADR_M3_PER_HR : 0;
  return purifier + boxFan;
}

export function computeIndoorSourceRateUgPerHr(
  config: IndoorConfig,
  flags: { isCookingHour: boolean; isIncenseHour: boolean }
): number {
  let source = 0;
  if (flags.isCookingHour) {
    const baseCooking = COOKING_SOURCE_UG_PER_HR[config.cookingFuel];
    source += config.hasChimneyOrExhaust ? baseCooking * CHIMNEY_EXHAUST_RETENTION : baseCooking;
  }
  if (flags.isIncenseHour && config.incenseOrCoilOn) {
    source += INCENSE_OR_COIL_UG_PER_HR;
  }
  return source;
}

/**
 * Steady-state mass-balance indoor PM2.5 concentration:
 * Cin = (ACH * P * Cout + S / V) / (ACH + k + CADR / V)
 */
export function computeIndoorPm25(coutUgM3: number, params: MassBalanceParams): number {
  const p = params.penetrationP ?? PENETRATION_FACTOR_P;
  const k = params.depositionK ?? DEPOSITION_RATE_K_PER_HR;
  const ach = Math.max(0, params.ach);
  const volumeM3 = Math.max(1, params.volumeM3);
  const cadrM3PerHr = Math.max(0, params.cadrM3PerHr);
  const cout = Math.max(0, coutUgM3);
  const source = Math.max(0, params.sourceUgPerHr);

  const numerator = ach * p * cout + source / volumeM3;
  const denominator = ach + k + cadrM3PerHr / volumeM3;
  if (denominator <= 0) return cout;
  return Number((numerator / denominator).toFixed(2));
}

export function computeHourIndoorPm25(
  coutUgM3: number,
  config: IndoorConfig,
  flags: { isCookingHour: boolean; isIncenseHour: boolean }
): number {
  const ach = ACH_BY_WINDOW_STATE[config.windowState];
  const volumeM3 = computeHomeVolumeM3(config.rooms);
  const cadrM3PerHr = computeEffectiveCadrM3PerHr(config);
  const sourceUgPerHr = computeIndoorSourceRateUgPerHr(config, flags);

  return computeIndoorPm25(coutUgM3, {
    ach,
    sourceUgPerHr,
    volumeM3,
    cadrM3PerHr,
  });
}

export function extractHourFromIso(isoLocal: string, fallbackHour: number): number {
  const timePart = isoLocal.split('T')[1];
  if (!timePart) return fallbackHour;
  const parsed = Number(timePart.slice(0, 2));
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= 23 ? parsed : fallbackHour;
}

export function isDefaultCookingHour(hour: number): boolean {
  return hour === 7 || hour === 19;
}

export function isDefaultIncenseHour(hour: number): boolean {
  return hour === 20 || hour === 21;
}

export function simulate24hIndoorSeries(
  hourly: HourlyAirPoint[],
  config: IndoorConfig
): HourlyIndoorPoint[] {
  return hourly.slice(0, 24).map((point, idx) => {
    const hour = extractHourFromIso(point.time, idx % 24);
    const cooking = isDefaultCookingHour(hour);
    const incense = isDefaultIncenseHour(hour);
    const indoorPm25 = computeHourIndoorPm25(point.pm25, config, {
      isCookingHour: cooking,
      isIncenseHour: incense,
    });

    return {
      time: point.time,
      hour,
      outdoorPm25: Number(point.pm25.toFixed(1)),
      indoorPm25: Number(indoorPm25.toFixed(1)),
      isCookingHour: cooking,
      isIncenseHour: incense,
    };
  });
}
