import { describe, expect, it } from 'vitest';
import { findBestAndWorst2HourWindows, getAqiBand } from './aqi';
import type { HourlyAirPoint } from '../types/saans';

describe('AQI scale and 2-hour window finder', () => {
  it('maps US AQI values across green to maroon bands', () => {
    expect(getAqiBand(25).label).toBe('Good');
    expect(getAqiBand(85).label).toBe('Moderate');
    expect(getAqiBand(125).label).toBe('Unhealthy for Sensitive Groups');
    expect(getAqiBand(175).label).toBe('Unhealthy');
    expect(getAqiBand(249).label).toBe('Very Unhealthy');
    expect(getAqiBand(380).label).toBe('Hazardous');
  });

  it('finds best and worst consecutive 2-hour windows in first 24 hours', () => {
    const sample: HourlyAirPoint[] = [
      { time: '2026-11-29T08:00', pm25: 180, pm10: 190, usAqi: 230, temperatureC: 15, humidityPct: 80, windSpeedKmh: 2 },
      { time: '2026-11-29T09:00', pm25: 160, pm10: 170, usAqi: 215, temperatureC: 17, humidityPct: 75, windSpeedKmh: 2 },
      { time: '2026-11-29T13:00', pm25: 65, pm10: 70, usAqi: 156, temperatureC: 23, humidityPct: 49, windSpeedKmh: 4 },
      { time: '2026-11-29T14:00', pm25: 61, pm10: 66, usAqi: 154, temperatureC: 24, humidityPct: 48, windSpeedKmh: 5 },
      { time: '2026-11-29T22:00', pm25: 230, pm10: 235, usAqi: 280, temperatureC: 16, humidityPct: 82, windSpeedKmh: 1 },
      { time: '2026-11-29T23:00', pm25: 240, pm10: 245, usAqi: 290, temperatureC: 15, humidityPct: 84, windSpeedKmh: 1 },
    ];

    const { best, worst } = findBestAndWorst2HourWindows(sample);
    expect(best).toEqual({
      startTime: '2026-11-29T13:00',
      endTime: '2026-11-29T14:00',
      avgPm25: 63,
      avgAqi: 155,
    });
    expect(worst).toEqual({
      startTime: '2026-11-29T22:00',
      endTime: '2026-11-29T23:00',
      avgPm25: 235,
      avgAqi: 285,
    });
  });

  it('returns nulls when fewer than 2 hourly points are given', () => {
    const { best, worst } = findBestAndWorst2HourWindows([]);
    expect(best).toBeNull();
    expect(worst).toBeNull();
  });
});
