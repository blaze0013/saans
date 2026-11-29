import type { DailyBreathLog, HouseholdProfile, IndoorConfig } from '../types/saans';

const PROFILE_KEY = 'saans.householdProfile.v1';
const DEMO_MODE_KEY = 'saans.demoMode.v1';
const TWIN_CONFIG_KEY = 'saans.twinConfig.v1';
const BREATH_LOGS_KEY = 'saans.breathLogs.v1';

export function loadHouseholdProfile(): HouseholdProfile | null {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as HouseholdProfile;
    if (!parsed || !parsed.location || !Array.isArray(parsed.members) || parsed.members.length === 0) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveHouseholdProfile(profile: HouseholdProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function loadDemoMode(): boolean {
  try {
    return localStorage.getItem(DEMO_MODE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveDemoMode(enabled: boolean): void {
  try {
    localStorage.setItem(DEMO_MODE_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}

export function loadTwinConfig(): IndoorConfig | null {
  try {
    const raw = localStorage.getItem(TWIN_CONFIG_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as IndoorConfig;
  } catch {
    return null;
  }
}

export function saveTwinConfig(config: IndoorConfig): void {
  try {
    localStorage.setItem(TWIN_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage errors
  }
}

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function loadBreathLogs(): DailyBreathLog[] {
  try {
    const raw = localStorage.getItem(BREATH_LOGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DailyBreathLog[]) : [];
  } catch {
    return [];
  }
}

export function saveBreathLogs(logs: DailyBreathLog[]): void {
  try {
    localStorage.setItem(BREATH_LOGS_KEY, JSON.stringify(logs));
  } catch {
    // Ignore storage errors
  }
}

export function createDemoSeedLogs(todayKey: string): DailyBreathLog[] {
  const [y, m, d] = todayKey.split('-').map(Number);
  const makeDate = (offset: number) => {
    const dt = new Date(Date.UTC(y, m - 1, d + offset));
    return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
      dt.getUTCDate()
    ).padStart(2, '0')}`;
  };

  return [
    {
      date: makeDate(-3),
      completedActionIds: ['close-windows-peak'],
      savedUg: 576.05,
    },
    {
      date: makeDate(-2),
      completedActionIds: ['close-windows-peak', 'shift-outdoor-best-window'],
      savedUg: 856.5,
    },
    {
      date: makeDate(-1),
      completedActionIds: ['close-windows-peak', 'wear-n95-commute'],
      savedUg: 1191.83,
    },
  ];
}
