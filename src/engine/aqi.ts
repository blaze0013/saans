import type { AqiBand, HourlyAirPoint, TwoHourWindow } from '../types/saans';

/**
 * Standard US EPA AQI scale (green to maroon).
 * Contrast-verified text colors are paired with each category background.
 */
export const US_AQI_BANDS: AqiBand[] = [
  {
    label: 'Good',
    min: 0,
    max: 50,
    bgHex: '#15803d',
    textHex: '#ffffff',
    borderHex: '#166534',
    badgeClass: 'bg-emerald-700 text-white border-emerald-800',
    guidance: 'Clean air. Normal outdoor activity is comfortable for most people.',
  },
  {
    label: 'Moderate',
    min: 51,
    max: 100,
    bgHex: '#ca8a04',
    textHex: '#ffffff',
    borderHex: '#a16207',
    badgeClass: 'bg-yellow-600 text-white border-yellow-700',
    guidance: 'Acceptable air. Unusually sensitive individuals should pace heavy exertion.',
  },
  {
    label: 'Unhealthy for Sensitive Groups',
    min: 101,
    max: 150,
    bgHex: '#ea580c',
    textHex: '#ffffff',
    borderHex: '#c2410c',
    badgeClass: 'bg-orange-600 text-white border-orange-700',
    guidance: 'Children, seniors, and people with asthma should shorten strenuous outdoor time.',
  },
  {
    label: 'Unhealthy',
    min: 151,
    max: 200,
    bgHex: '#dc2626',
    textHex: '#ffffff',
    borderHex: '#b91c1c',
    badgeClass: 'bg-red-600 text-white border-red-700',
    guidance: 'Everyone begins to feel effects. Move intense exercise indoors.',
  },
  {
    label: 'Very Unhealthy',
    min: 201,
    max: 300,
    bgHex: '#7e22ce',
    textHex: '#ffffff',
    borderHex: '#6b21a8',
    badgeClass: 'bg-purple-700 text-white border-purple-800',
    guidance: 'Health alert. Keep windows closed during peaks and limit outdoor trips.',
  },
  {
    label: 'Hazardous',
    min: 301,
    max: 1000,
    bgHex: '#7f1d1d',
    textHex: '#ffffff',
    borderHex: '#450a0a',
    badgeClass: 'bg-red-950 text-white border-red-900',
    guidance: 'Emergency-level smog. Stay indoors with filtration if possible.',
  },
];

export function getAqiBand(usAqi: number): AqiBand {
  const rounded = Math.max(0, Math.round(usAqi));
  for (const band of US_AQI_BANDS) {
    if (rounded >= band.min && rounded <= band.max) {
      return band;
    }
  }
  return US_AQI_BANDS[US_AQI_BANDS.length - 1];
}

/**
 * Finds the best (lowest average PM2.5, tie-breaking by US AQI) and worst
 * (highest average PM2.5) consecutive 2-hour windows within the next 24 hours.
 */
export function findBestAndWorst2HourWindows(hourly: HourlyAirPoint[]): {
  best: TwoHourWindow | null;
  worst: TwoHourWindow | null;
} {
  const horizon = hourly.slice(0, 24);
  if (horizon.length < 2) {
    return { best: null, worst: null };
  }

  let best: TwoHourWindow | null = null;
  let worst: TwoHourWindow | null = null;

  for (let i = 0; i < horizon.length - 1; i += 1) {
    const a = horizon[i];
    const b = horizon[i + 1];
    const avgPm25 = Number(((a.pm25 + b.pm25) / 2).toFixed(1));
    const avgAqi = Math.round((a.usAqi + b.usAqi) / 2);

    const candidate: TwoHourWindow = {
      startTime: a.time,
      endTime: b.time,
      avgAqi,
      avgPm25,
    };

    if (
      !best ||
      candidate.avgPm25 < best.avgPm25 ||
      (candidate.avgPm25 === best.avgPm25 && candidate.avgAqi < best.avgAqi)
    ) {
      best = candidate;
    }

    if (
      !worst ||
      candidate.avgPm25 > worst.avgPm25 ||
      (candidate.avgPm25 === worst.avgPm25 && candidate.avgAqi > worst.avgAqi)
    ) {
      worst = candidate;
    }
  }

  return { best, worst };
}
