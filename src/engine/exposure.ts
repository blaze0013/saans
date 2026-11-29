import type {
  ActivityType,
  AgeGroup,
  CommuteMode,
  FamilyMember,
  HouseholdExposure,
  HouseholdProfile,
  HourlyAirPoint,
  IndoorConfig,
  MemberExposure,
  SlotCategory,
  SlotExposure,
} from '../types/saans';
import {
  AGE_RISK_WEIGHT,
  AGE_VENTILATION_SCALE,
  ASTHMA_RISK_MULTIPLIER,
  CIGARETTE_EQUIVALENT_UG,
  CIGARETTE_HEURISTIC_LABEL,
  COMMUTE_EXPOSURE_FACTOR,
  RISK_WEIGHT_CAP,
  VENTILATION_RATES_M3_PER_MIN,
} from './constants';
import {
  buildDefaultIndoorConfig,
  computeHomeVolumeM3,
  computeHourIndoorPm25,
  computeIndoorPm25,
  extractHourFromIso,
  isDefaultIncenseHour,
} from './indoorModel';

export interface ExposureSimulationOptions {
  indoorConfig?: IndoorConfig;
  commuteModeOverride?: CommuteMode;
  outdoorHours?: [number, number];
  maskFiltrationOnCommuteAndOutdoor?: boolean;
}

export function getVentilationRateM3PerMin(activity: ActivityType, ageGroup: AgeGroup): number {
  return VENTILATION_RATES_M3_PER_MIN[activity] * AGE_VENTILATION_SCALE[ageGroup];
}

/**
 * Dose (µg) = PM2.5 (µg/m³) × ventilation rate (m³/min) × minutes
 */
export function computeDoseUg(
  pm25UgM3: number,
  activity: ActivityType,
  ageGroup: AgeGroup,
  minutes: number
): number {
  const safePm25 = Math.max(0, pm25UgM3);
  const safeMinutes = Math.max(0, minutes);
  const rate = getVentilationRateM3PerMin(activity, ageGroup);
  return Number((safePm25 * rate * safeMinutes).toFixed(2));
}

export function computeRiskWeight(member: Pick<FamilyMember, 'ageGroup' | 'asthma'>): number {
  const base = AGE_RISK_WEIGHT[member.ageGroup];
  const stacked = member.asthma ? base * ASTHMA_RISK_MULTIPLIER : base;
  return Number(Math.min(RISK_WEIGHT_CAP, stacked).toFixed(2));
}

export function computeCigaretteEquivalent(dailyDoseUg: number): {
  value: number;
  label: typeof CIGARETTE_HEURISTIC_LABEL;
} {
  const safeDose = Math.max(0, dailyDoseUg);
  return {
    value: Number((safeDose / CIGARETTE_EQUIVALENT_UG).toFixed(2)),
    label: CIGARETTE_HEURISTIC_LABEL,
  };
}

function getCommuteActivity(mode: CommuteMode, ageGroup: AgeGroup): ActivityType {
  if (ageGroup === 'senior') return 'rest';
  switch (mode) {
    case 'walk':
      return 'walking';
    case 'bike':
      return 'cycling';
    case 'bus':
    case 'two-wheeler':
      return 'light';
    case 'car':
      return 'rest';
  }
}

function resolveSlotTemplate(
  hour: number,
  member: FamilyMember,
  commuteMode: CommuteMode,
  outdoorHours: [number, number]
): {
  category: SlotCategory;
  activity: ActivityType;
  environment: SlotExposure['environment'];
} {
  if (hour === outdoorHours[0] || hour === outdoorHours[1]) {
    return {
      category: 'outdoor_play',
      activity: member.ageGroup === 'senior' ? 'light' : 'walking',
      environment: 'outdoor',
    };
  }

  if (hour === 8 || hour === 18) {
    return {
      category: 'commute',
      activity: getCommuteActivity(commuteMode, member.ageGroup),
      environment: member.ageGroup === 'senior' ? 'indoor_home' : 'commute',
    };
  }

  if (hour === 7 || hour === 19) {
    return {
      category: 'cooking',
      activity: member.ageGroup === 'adult' ? 'light' : 'rest',
      environment: 'indoor_home',
    };
  }

  if (hour >= 9 && hour <= 15) {
    return {
      category: 'school_or_work',
      activity: member.ageGroup === 'child' ? 'light' : 'rest',
      environment: member.ageGroup === 'senior' ? 'indoor_home' : 'indoor_away',
    };
  }

  if (hour >= 20 && hour <= 22) {
    return {
      category: 'evening',
      activity: 'rest',
      environment: 'indoor_home',
    };
  }

  return {
    category: 'sleep',
    activity: 'sleep',
    environment: 'indoor_home',
  };
}

export function computeMemberExposure(
  member: FamilyMember,
  household: HouseholdProfile,
  hourly: HourlyAirPoint[],
  options: ExposureSimulationOptions = {}
): MemberExposure {
  const dayHours = hourly.slice(0, 24);
  const indoorConfig = options.indoorConfig ?? buildDefaultIndoorConfig(household.home);
  const commuteMode = options.commuteModeOverride ?? household.commuteMode;
  const outdoorHours = options.outdoorHours ?? [16, 17];
  const maskFactor = options.maskFiltrationOnCommuteAndOutdoor ? 0.5 : 1.0;

  const slots: SlotExposure[] = dayHours.map((point, idx) => {
    const hour = extractHourFromIso(point.time, idx % 24);
    const template = resolveSlotTemplate(hour, member, commuteMode, outdoorHours);

    let concentration = point.pm25;
    if (template.environment === 'indoor_home') {
      concentration = computeHourIndoorPm25(point.pm25, indoorConfig, {
        isCookingHour: template.category === 'cooking',
        isIncenseHour: isDefaultIncenseHour(hour),
      });
    } else if (template.environment === 'indoor_away') {
      // Away indoor (school/office): closed/cracked building without home cooking or purifier
      concentration = computeIndoorPm25(point.pm25, {
        ach: 1.0,
        sourceUgPerHr: 0,
        volumeM3: computeHomeVolumeM3(household.home.rooms),
        cadrM3PerHr: 0,
      });
    } else if (template.environment === 'commute') {
      concentration = Number((point.pm25 * COMMUTE_EXPOSURE_FACTOR[commuteMode] * maskFactor).toFixed(2));
    } else if (template.environment === 'outdoor') {
      concentration = Number((point.pm25 * maskFactor).toFixed(2));
    }

    const ventilationM3PerMin = getVentilationRateM3PerMin(template.activity, member.ageGroup);
    const doseUg = computeDoseUg(concentration, template.activity, member.ageGroup, 60);

    return {
      hour,
      time: point.time,
      category: template.category,
      activity: template.activity,
      environment: template.environment,
      pm25UgM3: concentration,
      ventilationM3PerMin,
      doseUg,
    };
  });

  const totalDoseUg = Number(slots.reduce((sum, s) => sum + s.doseUg, 0).toFixed(2));
  const riskWeight = computeRiskWeight(member);
  const riskWeightedDoseUg = Number((totalDoseUg * riskWeight).toFixed(2));
  const cig = computeCigaretteEquivalent(totalDoseUg);

  return {
    memberId: member.id,
    memberName: member.name,
    ageGroup: member.ageGroup,
    riskWeight,
    totalDoseUg,
    riskWeightedDoseUg,
    cigaretteEquivalent: cig.value,
    cigaretteLabel: cig.label,
    slots,
  };
}

export function computeHouseholdExposure(
  household: HouseholdProfile,
  hourly: HourlyAirPoint[],
  options: ExposureSimulationOptions = {}
): HouseholdExposure {
  const members = household.members.map((m) =>
    computeMemberExposure(m, household, hourly, options)
  );
  const totalDoseUg = Number(members.reduce((sum, m) => sum + m.totalDoseUg, 0).toFixed(2));
  const totalRiskWeightedDoseUg = Number(
    members.reduce((sum, m) => sum + m.riskWeightedDoseUg, 0).toFixed(2)
  );
  const avgMemberDoseUg =
    members.length > 0 ? Number((totalDoseUg / members.length).toFixed(2)) : 0;
  const cig = computeCigaretteEquivalent(totalDoseUg);

  return {
    totalDoseUg,
    avgMemberDoseUg,
    totalRiskWeightedDoseUg,
    totalCigaretteEquivalent: cig.value,
    cigaretteLabel: cig.label,
    members,
  };
}

export interface TwinComparisonSummary {
  baselineAvgIndoorPm25: number;
  twinAvgIndoorPm25: number;
  pm25DeltaUgM3: number;
  doseBeforeUg: number;
  doseAfterUg: number;
  deltaDoseUg: number;
  deltaPercent: number;
  cigaretteDelta: number;
  cigaretteLabel: 'rough heuristic';
}

export function computeTwinComparison(
  household: HouseholdProfile,
  hourly: HourlyAirPoint[],
  twinConfig: IndoorConfig
): TwinComparisonSummary {
  const baselineConfig = buildDefaultIndoorConfig(household.home);
  const dayHours = hourly.slice(0, 24);

  const baselineSeries = dayHours.map((pt, idx) =>
    computeHourIndoorPm25(pt.pm25, baselineConfig, {
      isCookingHour: idx % 24 === 7 || idx % 24 === 19,
      isIncenseHour: idx % 24 === 20 || idx % 24 === 21,
    })
  );
  const twinSeries = dayHours.map((pt, idx) =>
    computeHourIndoorPm25(pt.pm25, twinConfig, {
      isCookingHour: idx % 24 === 7 || idx % 24 === 19,
      isIncenseHour: idx % 24 === 20 || idx % 24 === 21,
    })
  );

  const avg = (arr: number[]) =>
    arr.length > 0 ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1)) : 0;

  const baselineAvgIndoorPm25 = avg(baselineSeries);
  const twinAvgIndoorPm25 = avg(twinSeries);
  const pm25DeltaUgM3 = Number((twinAvgIndoorPm25 - baselineAvgIndoorPm25).toFixed(1));

  const before = computeHouseholdExposure(household, hourly, { indoorConfig: baselineConfig });
  const after = computeHouseholdExposure(household, hourly, { indoorConfig: twinConfig });
  const deltaDoseUg = Number((after.totalDoseUg - before.totalDoseUg).toFixed(2));
  const deltaPercent =
    before.totalDoseUg > 0
      ? Number(((deltaDoseUg / before.totalDoseUg) * 100).toFixed(1))
      : 0;
  const cigaretteDelta = Number(
    (after.totalCigaretteEquivalent - before.totalCigaretteEquivalent).toFixed(2)
  );

  return {
    baselineAvgIndoorPm25,
    twinAvgIndoorPm25,
    pm25DeltaUgM3,
    doseBeforeUg: before.totalDoseUg,
    doseAfterUg: after.totalDoseUg,
    deltaDoseUg,
    deltaPercent,
    cigaretteDelta,
    cigaretteLabel: CIGARETTE_HEURISTIC_LABEL,
  };
}
