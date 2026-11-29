import { describe, expect, it } from 'vitest';
import {
  computeCombinedActionSavingsUg,
  computeCommunityBlockImpact,
  computeWeeklyBreathSummary,
} from './community';
import { DEMO_HOUSEHOLD, getDemoAirQuality } from '../services/demoData';

describe('Community Block Brief & Weekly Breath Tracker engine', () => {
  it('computes combined community savings for N households without double counting', () => {
    const demoAir = getDemoAirQuality();
    const single = computeCommunityBlockImpact(DEMO_HOUSEHOLD, demoAir.hourly, 1);
    const fifty = computeCommunityBlockImpact(DEMO_HOUSEHOLD, demoAir.hourly, 50);

    expect(single.collectiveActions).toHaveLength(3);
    expect(single.perHouseholdSavedUg).toBeGreaterThan(0);
    expect(fifty.totalSavedUg).toBeCloseTo(single.perHouseholdSavedUg * 50, 0);
    expect(fifty.totalCigarettesSaved).toBeCloseTo(fifty.totalSavedUg / 22, 1);
    expect(fifty.cigaretteLabel).toBe('rough heuristic');
  });

  it('computes zero combined savings when no actions are checked', () => {
    const demoAir = getDemoAirQuality();
    expect(computeCombinedActionSavingsUg([], DEMO_HOUSEHOLD, demoAir.hourly)).toBe(0);
  });

  it('computes 7-day weekly saved total and consecutive streaks', () => {
    const logs = [
      { date: '2026-11-26', completedActionIds: ['run-hepa-purifier'], savedUg: 1159.6 },
      { date: '2026-11-27', completedActionIds: ['run-hepa-purifier'], savedUg: 1159.6 },
      { date: '2026-11-28', completedActionIds: ['close-windows-peak'], savedUg: 576.1 },
    ];

    const summary = computeWeeklyBreathSummary(logs, '2026-11-29');
    expect(summary.days).toHaveLength(7);
    expect(summary.currentStreakDays).toBe(3);
    expect(summary.weeklySavedUg).toBeCloseTo(2895.3, 1);
    expect(summary.cigaretteLabel).toBe('rough heuristic');

    // Adding today extends streak to 4
    const withToday = computeWeeklyBreathSummary(
      [...logs, { date: '2026-11-29', completedActionIds: ['wear-n95-commute'], savedUg: 615.8 }],
      '2026-11-29'
    );
    expect(withToday.currentStreakDays).toBe(4);
  });
});
