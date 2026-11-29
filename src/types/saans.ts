export type AgeGroup = 'child' | 'adult' | 'senior';

export type CommuteMode = 'walk' | 'bike' | 'bus' | 'car' | 'two-wheeler';

export type WindowHabit = 'closed' | 'cracked' | 'open';

export type CookingFuel = 'lpg' | 'induction' | 'wood_chulha';

export interface FamilyMember {
  id: string;
  name: string;
  ageGroup: AgeGroup;
  asthma: boolean;
  pregnancy: boolean;
}

export interface HomeProfile {
  rooms: number;
  windowHabit: WindowHabit;
  hasPurifier: boolean;
  cookingFuel: CookingFuel;
  usesIncenseOrCoil: boolean;
}

export interface HouseholdProfile {
  location: CityLocation;
  members: FamilyMember[];
  commuteMode: CommuteMode;
  home: HomeProfile;
}

export interface CityLocation {
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
}

export interface HourlyAirPoint {
  time: string;
  pm25: number;
  pm10: number;
  usAqi: number;
  temperatureC: number | null;
  humidityPct: number | null;
  windSpeedKmh: number | null;
}

export interface AirQualityBundle {
  location: CityLocation;
  fetchedAtIso: string;
  source: string;
  isDemo: boolean;
  current: HourlyAirPoint;
  hourly: HourlyAirPoint[];
}

export interface AqiBand {
  label: string;
  min: number;
  max: number;
  bgHex: string;
  textHex: string;
  borderHex: string;
  badgeClass: string;
  guidance: string;
}

export interface TwoHourWindow {
  startTime: string;
  endTime: string;
  avgAqi: number;
  avgPm25: number;
}

export type ActivityType = 'sleep' | 'rest' | 'light' | 'walking' | 'cycling';

export type SlotCategory =
  | 'sleep'
  | 'commute'
  | 'school_or_work'
  | 'outdoor_play'
  | 'cooking'
  | 'evening';

export interface IndoorConfig {
  rooms: number;
  windowState: WindowHabit;
  purifierOn: boolean;
  purifierCadr: number;
  diyBoxFanOn: boolean;
  cookingFuel: CookingFuel;
  hasChimneyOrExhaust: boolean;
  incenseOrCoilOn: boolean;
}

export interface HourlyIndoorPoint {
  time: string;
  hour: number;
  outdoorPm25: number;
  indoorPm25: number;
  isCookingHour: boolean;
  isIncenseHour: boolean;
}

export interface SlotExposure {
  hour: number;
  time: string;
  category: SlotCategory;
  activity: ActivityType;
  environment: 'indoor_home' | 'indoor_away' | 'outdoor' | 'commute';
  pm25UgM3: number;
  ventilationM3PerMin: number;
  doseUg: number;
}

export interface MemberExposure {
  memberId: string;
  memberName: string;
  ageGroup: AgeGroup;
  riskWeight: number;
  totalDoseUg: number;
  riskWeightedDoseUg: number;
  cigaretteEquivalent: number;
  cigaretteLabel: 'rough heuristic';
  slots: SlotExposure[];
}

export interface HouseholdExposure {
  totalDoseUg: number;
  avgMemberDoseUg: number;
  totalRiskWeightedDoseUg: number;
  totalCigaretteEquivalent: number;
  cigaretteLabel: 'rough heuristic';
  members: MemberExposure[];
}

export interface EngineRecommendation {
  id: string;
  action: string;
  category: 'home' | 'source' | 'timing' | 'commute';
  doseBeforeUg: number;
  doseAfterUg: number;
  savedUg: number;
  savedPercent: number;
}

export interface DailyPlanStep {
  time: string;
  member: string;
  action: string;
  why: string;
  engineActionId: string;
}

export interface GeneratedDailyPlan {
  todayPlan: DailyPlanStep[];
  sustainableAlternatives: string[];
  familyTalkingPoint: string;
}

export interface AskMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  sourceLabel?: string;
}

export interface DailyBreathLog {
  date: string; // YYYY-MM-DD
  completedActionIds: string[];
  savedUg: number;
}

export interface CommunityBlockImpact {
  householdCountN: number;
  bestWindow: TwoHourWindow | null;
  worstWindow: TwoHourWindow | null;
  collectiveActions: EngineRecommendation[];
  perHouseholdSavedUg: number;
  totalSavedUg: number;
  totalCigarettesSaved: number;
  cigaretteLabel: 'rough heuristic';
}

export interface WeeklyBreathSummary {
  weeklySavedUg: number;
  weeklyCigarettesSaved: number;
  cigaretteLabel: 'rough heuristic';
  currentStreakDays: number;
  days: Array<{
    date: string;
    shortDay: string;
    savedUg: number;
    actionsCount: number;
  }>;
}

