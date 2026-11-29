import type { AgeGroup, ActivityType, CommuteMode, CookingFuel, WindowHabit } from '../types/saans';

/**
 * Breathing ventilation rates in m³/min by activity level.
 */
export const VENTILATION_RATES_M3_PER_MIN: Record<ActivityType, number> = {
  sleep: 0.006,
  rest: 0.0075,
  light: 0.015,
  walking: 0.025,
  cycling: 0.04,
};

/**
 * Age-group scaling factors applied to base ventilation rates.
 */
export const AGE_VENTILATION_SCALE: Record<AgeGroup, number> = {
  child: 0.6,
  adult: 1.0,
  senior: 0.8,
};

/**
 * Vulnerability risk weights. Stacked multipliers are capped at RISK_WEIGHT_CAP (2.0).
 */
export const AGE_RISK_WEIGHT: Record<AgeGroup, number> = {
  child: 1.3,
  adult: 1.0,
  senior: 1.3,
};

export const ASTHMA_RISK_MULTIPLIER = 1.5;
export const RISK_WEIGHT_CAP = 2.0;

/**
 * Indoor mass-balance model constants:
 * Cin = (ACH * P * Cout + S / V) / (ACH + k + CADR / V)
 */
export const PENETRATION_FACTOR_P = 0.8;
export const DEPOSITION_RATE_K_PER_HR = 0.3;

export const ACH_BY_WINDOW_STATE: Record<WindowHabit, number> = {
  closed: 0.3,
  cracked: 1.0,
  open: 3.0,
};

export const DEFAULT_ROOM_VOLUME_M3 = 36;
export const DEFAULT_HEPA_CADR_M3_PER_HR = 250;
export const DIY_BOX_FAN_CADR_M3_PER_HR = 180;

/**
 * Indoor PM2.5 emission rates S (µg/hr) during active source hours.
 */
export const COOKING_SOURCE_UG_PER_HR: Record<CookingFuel, number> = {
  induction: 150,
  lpg: 900,
  wood_chulha: 6000,
};

export const CHIMNEY_EXHAUST_RETENTION = 0.3; // 70% reduction in indoor cooking emission S
export const INCENSE_OR_COIL_UG_PER_HR = 1200;

/**
 * On-road commute microenvironment multiplier relative to ambient Cout.
 */
export const COMMUTE_EXPOSURE_FACTOR: Record<CommuteMode, number> = {
  walk: 1.15,
  bike: 1.2,
  'two-wheeler': 1.25,
  bus: 0.9,
  car: 0.6,
};

export const CIGARETTE_EQUIVALENT_UG = 22;
export const CIGARETTE_HEURISTIC_LABEL = 'rough heuristic' as const;
