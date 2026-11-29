import type { AirQualityBundle, CityLocation, HourlyAirPoint } from '../types/saans';

interface GeocodingResponse {
  results?: Array<{
    id: number;
    name: string;
    latitude: number;
    longitude: number;
    country?: string;
    admin1?: string;
    timezone?: string;
  }>;
}

interface AirQualityResponse {
  timezone?: string;
  current?: {
    time?: string;
    pm10?: number | null;
    pm2_5?: number | null;
    us_aqi?: number | null;
  };
  hourly?: {
    time?: string[];
    pm10?: Array<number | null>;
    pm2_5?: Array<number | null>;
    us_aqi?: Array<number | null>;
  };
}

interface WeatherForecastResponse {
  current?: {
    time?: string;
    temperature_2m?: number | null;
    relative_humidity_2m?: number | null;
    wind_speed_10m?: number | null;
  };
  hourly?: {
    time?: string[];
    temperature_2m?: Array<number | null>;
    relative_humidity_2m?: Array<number | null>;
    wind_speed_10m?: Array<number | null>;
  };
}

export async function searchCities(query: string): Promise<CityLocation[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    trimmed
  )}&count=6&language=en&format=json`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Geocoding failed (${res.status})`);
  }
  const data = (await res.json()) as GeocodingResponse;
  return (data.results ?? []).map((item) => ({
    name: item.name,
    admin1: item.admin1,
    country: item.country,
    latitude: item.latitude,
    longitude: item.longitude,
    timezone: item.timezone,
  }));
}

export async function fetchAirQualityAndWeather(location: CityLocation): Promise<AirQualityBundle> {
  const lat = location.latitude.toFixed(5);
  const lon = location.longitude.toFixed(5);

  const aqUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&hourly=pm10,pm2_5,us_aqi&current=pm10,pm2_5,us_aqi&forecast_days=2&timezone=auto`;
  const wxUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&hourly=temperature_2m,relative_humidity_2m,wind_speed_10m&current=temperature_2m,relative_humidity_2m,wind_speed_10m&forecast_days=2&timezone=auto`;

  const [aqRes, wxRes] = await Promise.all([fetch(aqUrl), fetch(wxUrl)]);
  if (!aqRes.ok) {
    throw new Error(`Air quality request failed (${aqRes.status})`);
  }
  if (!wxRes.ok) {
    throw new Error(`Weather forecast request failed (${wxRes.status})`);
  }

  const aq = (await aqRes.json()) as AirQualityResponse;
  const wx = (await wxRes.json()) as WeatherForecastResponse;

  const times = aq.hourly?.time ?? [];
  const pm25List = aq.hourly?.pm2_5 ?? [];
  const pm10List = aq.hourly?.pm10 ?? [];
  const aqiList = aq.hourly?.us_aqi ?? [];

  const wxTimes = wx.hourly?.time ?? [];
  const wxIndexByTime = new Map<string, number>();
  wxTimes.forEach((t, idx) => wxIndexByTime.set(t, idx));

  const hourly: HourlyAirPoint[] = times.map((time, idx) => {
    const wxIdx = wxIndexByTime.get(time) ?? idx;
    return {
      time,
      pm25: Number((pm25List[idx] ?? 0).toFixed(1)),
      pm10: Number((pm10List[idx] ?? 0).toFixed(1)),
      usAqi: Math.round(aqiList[idx] ?? 0),
      temperatureC: wx.hourly?.temperature_2m?.[wxIdx] ?? null,
      humidityPct: wx.hourly?.relative_humidity_2m?.[wxIdx] ?? null,
      windSpeedKmh: wx.hourly?.wind_speed_10m?.[wxIdx] ?? null,
    };
  });

  const firstHour = hourly[0];
  const current: HourlyAirPoint = {
    time: aq.current?.time ?? firstHour?.time ?? new Date().toISOString(),
    pm25: Number((aq.current?.pm2_5 ?? firstHour?.pm25 ?? 0).toFixed(1)),
    pm10: Number((aq.current?.pm10 ?? firstHour?.pm10 ?? 0).toFixed(1)),
    usAqi: Math.round(aq.current?.us_aqi ?? firstHour?.usAqi ?? 0),
    temperatureC: wx.current?.temperature_2m ?? firstHour?.temperatureC ?? null,
    humidityPct: wx.current?.relative_humidity_2m ?? firstHour?.humidityPct ?? null,
    windSpeedKmh: wx.current?.wind_speed_10m ?? firstHour?.windSpeedKmh ?? null,
  };

  return {
    location: {
      ...location,
      timezone: aq.timezone ?? location.timezone,
    },
    fetchedAtIso: new Date().toISOString(),
    source: 'Open-Meteo Air Quality & Weather APIs',
    isDemo: false,
    current,
    hourly,
  };
}
