import { describe, expect, it } from 'vitest';
import {
  computeCigaretteEquivalent,
  computeDoseUg,
  computeHouseholdExposure,
  computeMemberExposure,
  computeRiskWeight,
  computeTwinComparison,
  getVentilationRateM3PerMin,
} from './exposure';
import {
  buildDefaultIndoorConfig,
  computeIndoorPm25,
  simulate24hIndoorSeries,
} from './indoorModel';
import {
  evaluateAllRecommendations,
  getTopHomeHacks,
  recommendCloseWindows,
  recommendHepaPurifier,
  recommendStopIncenseOrCoil,
} from './recommendations';
import { DEMO_HOUSEHOLD, getDemoAirQuality } from '../services/demoData';

describe('Exposure Engine — ventilation, dose & risk weights', () => {
  it('computes ventilation rates by activity and scales by age group', () => {
    expect(getVentilationRateM3PerMin('sleep', 'adult')).toBeCloseTo(0.006, 6);
    expect(getVentilationRateM3PerMin('rest', 'adult')).toBeCloseTo(0.0075, 6);
    expect(getVentilationRateM3PerMin('light', 'adult')).toBeCloseTo(0.015, 6);
    expect(getVentilationRateM3PerMin('walking', 'adult')).toBeCloseTo(0.025, 6);
    expect(getVentilationRateM3PerMin('cycling', 'adult')).toBeCloseTo(0.04, 6);

    // Child 0.6x, Senior 0.8x
    expect(getVentilationRateM3PerMin('walking', 'child')).toBeCloseTo(0.015, 6);
    expect(getVentilationRateM3PerMin('walking', 'senior')).toBeCloseTo(0.02, 6);
  });

  it('computes dose (µg) = PM2.5 * ventilation * minutes', () => {
    // 100 µg/m³ * 0.025 m³/min * 60 min = 150 µg
    expect(computeDoseUg(100, 'walking', 'adult', 60)).toBe(150);
    // Child walking: 100 * (0.025 * 0.6) * 60 = 90 µg
    expect(computeDoseUg(100, 'walking', 'child', 60)).toBe(90);
    // Zero clamps negative inputs
    expect(computeDoseUg(-10, 'rest', 'adult', 60)).toBe(0);
  });

  it('stacks risk weights and caps at 2.0', () => {
    expect(computeRiskWeight({ ageGroup: 'adult', asthma: false })).toBe(1.0);
    expect(computeRiskWeight({ ageGroup: 'child', asthma: false })).toBe(1.3);
    expect(computeRiskWeight({ ageGroup: 'senior', asthma: false })).toBe(1.3);
    expect(computeRiskWeight({ ageGroup: 'adult', asthma: true })).toBe(1.5);
    expect(computeRiskWeight({ ageGroup: 'child', asthma: true })).toBe(1.95);
    expect(computeRiskWeight({ ageGroup: 'senior', asthma: true })).toBe(1.95);
  });

  it('computes cigarette equivalent divided by 22 with rough heuristic label', () => {
    const res = computeCigaretteEquivalent(110);
    expect(res.value).toBe(5);
    expect(res.label).toBe('rough heuristic');
  });
});

describe('Exposure Engine — indoor mass-balance model', () => {
  it('computes Cin = (ACH*P*Cout + S/V) / (ACH + k + CADR/V)', () => {
    // Cout=100, ACH=1.0, P=0.8, k=0.3, S=0, V=108, CADR=0 -> 80 / 1.3 = 61.54
    expect(
      computeIndoorPm25(100, {
        ach: 1.0,
        sourceUgPerHr: 0,
        volumeM3: 108,
        cadrM3PerHr: 0,
      })
    ).toBe(61.54);

    // Closed windows (ACH=0.3) + HEPA purifier (CADR=250, V=108 -> CADR/V=2.3148):
    // (0.3*0.8*100) / (0.3 + 0.3 + 250/108) = 24 / 2.9148 = 8.23
    expect(
      computeIndoorPm25(100, {
        ach: 0.3,
        sourceUgPerHr: 0,
        volumeM3: 108,
        cadrM3PerHr: 250,
      })
    ).toBe(8.23);
  });

  it('simulates 24h indoor series reflecting cooking and incense spikes', () => {
    const demoAir = getDemoAirQuality();
    const config = buildDefaultIndoorConfig(DEMO_HOUSEHOLD.home);
    const series = simulate24hIndoorSeries(demoAir.hourly, config);
    expect(series).toHaveLength(24);
    const cookingHour = series.find((p) => p.hour === 7);
    const incenseHour = series.find((p) => p.hour === 20);
    expect(cookingHour?.isCookingHour).toBe(true);
    expect(incenseHour?.isIncenseHour).toBe(true);
    expect(series.every((p) => p.indoorPm25 >= 0)).toBe(true);
  });
});

describe('Exposure Engine — daily slots and recommendations', () => {
  it('splits the day into 24 hourly slots across the 6 routine categories', () => {
    const demoAir = getDemoAirQuality();
    const member = DEMO_HOUSEHOLD.members[0];
    const result = computeMemberExposure(member, DEMO_HOUSEHOLD, demoAir.hourly);

    expect(result.slots).toHaveLength(24);
    const categories = new Set(result.slots.map((s) => s.category));
    expect(categories).toEqual(
      new Set(['sleep', 'commute', 'school_or_work', 'outdoor_play', 'cooking', 'evening'])
    );
    expect(result.totalDoseUg).toBeGreaterThan(0);
    expect(result.cigaretteLabel).toBe('rough heuristic');
  });

  it('computes deterministic household exposure and positive savings for interventions', () => {
    const demoAir = getDemoAirQuality();
    const baseline = computeHouseholdExposure(DEMO_HOUSEHOLD, demoAir.hourly);
    expect(baseline.members).toHaveLength(DEMO_HOUSEHOLD.members.length);
    expect(baseline.totalDoseUg).toBeGreaterThan(0);

    const closeWin = recommendCloseWindows(DEMO_HOUSEHOLD, demoAir.hourly);
    const hepa = recommendHepaPurifier(DEMO_HOUSEHOLD, demoAir.hourly);
    const noIncense = recommendStopIncenseOrCoil(DEMO_HOUSEHOLD, demoAir.hourly);

    for (const rec of [closeWin, hepa, noIncense]) {
      expect(rec.doseBeforeUg).toBe(baseline.totalDoseUg);
      expect(rec.doseAfterUg).toBeLessThan(rec.doseBeforeUg);
      expect(rec.savedUg).toBeCloseTo(rec.doseBeforeUg - rec.doseAfterUg, 1);
      expect(rec.savedPercent).toBeGreaterThan(0);
      expect(rec.savedPercent).toBeLessThanOrEqual(100);
    }
  });

  it('ranks recommendations and top 3 home hacks in descending µg saved order', () => {
    const demoAir = getDemoAirQuality();
    const all = evaluateAllRecommendations(DEMO_HOUSEHOLD, demoAir.hourly);
    expect(all.length).toBeGreaterThanOrEqual(5);
    for (let i = 1; i < all.length; i += 1) {
      expect(all[i - 1].savedUg).toBeGreaterThanOrEqual(all[i].savedUg);
    }

    const topHacks = getTopHomeHacks(DEMO_HOUSEHOLD, demoAir.hourly, undefined, 3);
    expect(topHacks).toHaveLength(3);
    expect(topHacks.every((h) => h.category === 'home' || h.category === 'source')).toBe(true);
    expect(topHacks[0].savedUg).toBeGreaterThanOrEqual(topHacks[1].savedUg);
  });

  it('computes twin comparison delta against household baseline', () => {
    const demoAir = getDemoAirQuality();
    const improved = {
      ...buildDefaultIndoorConfig(DEMO_HOUSEHOLD.home),
      windowState: 'closed' as const,
      purifierOn: true,
      purifierCadr: 250,
    };
    const cmp = computeTwinComparison(DEMO_HOUSEHOLD, demoAir.hourly, improved);
    expect(cmp.twinAvgIndoorPm25).toBeLessThan(cmp.baselineAvgIndoorPm25);
    expect(cmp.pm25DeltaUgM3).toBeLessThan(0);
    expect(cmp.deltaDoseUg).toBeLessThan(0);
    expect(cmp.deltaPercent).toBeLessThan(0);
    expect(cmp.cigaretteLabel).toBe('rough heuristic');
  });
});
