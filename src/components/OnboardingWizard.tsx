import { useState, type FormEvent } from 'react';
import { MapPin, Navigation, Plus, Trash2, Sparkles, Search, Loader2 } from 'lucide-react';
import type {
  AgeGroup,
  CityLocation,
  CommuteMode,
  CookingFuel,
  FamilyMember,
  HouseholdProfile,
  WindowHabit,
} from '../types/saans';
import { searchCities } from '../services/openMeteo';
import { DEMO_HOUSEHOLD } from '../services/demoData';

interface OnboardingWizardProps {
  initialProfile: HouseholdProfile | null;
  onComplete: (profile: HouseholdProfile, useDemo: boolean) => void;
  onCancel?: () => void;
}

const COMMUTE_OPTIONS: Array<{ value: CommuteMode; label: string }> = [
  { value: 'walk', label: 'Walk' },
  { value: 'bike', label: 'Bicycle' },
  { value: 'bus', label: 'Bus / Metro' },
  { value: 'car', label: 'Car (AC / closed)' },
  { value: 'two-wheeler', label: 'Two-wheeler' },
];

const WINDOW_OPTIONS: Array<{ value: WindowHabit; label: string }> = [
  { value: 'closed', label: 'Mostly closed' },
  { value: 'cracked', label: 'Cracked / partial' },
  { value: 'open', label: 'Wide open' },
];

const FUEL_OPTIONS: Array<{ value: CookingFuel; label: string }> = [
  { value: 'lpg', label: 'LPG gas' },
  { value: 'induction', label: 'Induction / electric' },
  { value: 'wood_chulha', label: 'Wood / chulha' },
];

export function OnboardingWizard({ initialProfile, onComplete, onCancel }: OnboardingWizardProps) {
  const base = initialProfile ?? DEMO_HOUSEHOLD;

  const [location, setLocation] = useState<CityLocation>(base.location);
  const [cityQuery, setCityQuery] = useState(base.location.name);
  const [cityResults, setCityResults] = useState<CityLocation[]>([]);
  const [searchingCity, setSearchingCity] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const [members, setMembers] = useState<FamilyMember[]>(base.members);
  const [commuteMode, setCommuteMode] = useState<CommuteMode>(base.commuteMode);
  const [rooms, setRooms] = useState<number>(base.home.rooms);
  const [windowHabit, setWindowHabit] = useState<WindowHabit>(base.home.windowHabit);
  const [hasPurifier, setHasPurifier] = useState<boolean>(base.home.hasPurifier);
  const [cookingFuel, setCookingFuel] = useState<CookingFuel>(base.home.cookingFuel);
  const [usesIncenseOrCoil, setUsesIncenseOrCoil] = useState<boolean>(base.home.usesIncenseOrCoil);

  async function handleCitySearch() {
    if (cityQuery.trim().length < 2) {
      setLocationError('Enter at least 2 characters to search for a city.');
      return;
    }
    setSearchingCity(true);
    setLocationError(null);
    try {
      const results = await searchCities(cityQuery);
      setCityResults(results);
      if (results.length === 0) {
        setLocationError('No matching cities found. Try another spelling or use Demo Mode.');
      }
    } catch {
      setLocationError('City search could not reach Open-Meteo. You can still use Demo Mode.');
    } finally {
      setSearchingCity(false);
    }
  }

  function handleGeolocation() {
    if (!navigator.geolocation) {
      setLocationError('Browser geolocation is unavailable on this device.');
      return;
    }
    setGeoLoading(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lon = Number(pos.coords.longitude.toFixed(4));
        const loc: CityLocation = {
          name: `My Location (${lat.toFixed(2)}°, ${lon.toFixed(2)}°)`,
          latitude: lat,
          longitude: lon,
        };
        setLocation(loc);
        setCityQuery(loc.name);
        setCityResults([]);
        setGeoLoading(false);
      },
      () => {
        setLocationError('Location permission denied or unavailable. Please search a city.');
        setGeoLoading(false);
      },
      { timeout: 8000 }
    );
  }

  function addMember() {
    setMembers((prev) => [
      ...prev,
      {
        id: `m-${Date.now()}`,
        name: `Member ${prev.length + 1}`,
        ageGroup: 'adult',
        asthma: false,
        pregnancy: false,
      },
    ]);
  }

  function updateMember(id: string, patch: Partial<FamilyMember>) {
    setMembers((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  }

  function removeMember(id: string) {
    setMembers((prev) => (prev.length > 1 ? prev.filter((m) => m.id !== id) : prev));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanedMembers = members.map((m, i) => ({
      ...m,
      name: m.name.trim() || `Member ${i + 1}`,
    }));

    onComplete(
      {
        location,
        members: cleanedMembers,
        commuteMode,
        home: {
          rooms: Math.max(1, Math.min(10, rooms)),
          windowHabit,
          hasPurifier,
          cookingFuel,
          usesIncenseOrCoil,
        },
      },
      false
    );
  }

  return (
    <section
      aria-labelledby="onboarding-title"
      className="card mx-auto max-w-3xl space-y-6 border-ink/10 p-5 sm:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ink/10 pb-4">
        <div>
          <h1 id="onboarding-title" className="text-xl font-bold text-ink sm:text-2xl">
            Set up your household breathing profile
          </h1>
          <p className="mt-1 text-sm text-ink/75">
            Tailor live air forecasts and daily exposure budgets to your city, family, and home.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onComplete(DEMO_HOUSEHOLD, true)}
          className="inline-flex items-center gap-1.5 rounded-full border border-ink bg-surface px-4 py-2 text-xs font-semibold text-ink transition hover:bg-sky-100/50 focus:outline-none focus:ring-2 focus:ring-lime-400"
        >
          <Sparkles className="h-4 w-4 text-olive" aria-hidden="true" />
          Load Sample Delhi Family
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-7">
        {/* Location */}
        <div className="space-y-3">
          <h2 className="eyebrow font-semibold text-ink/75">
            1. Location
          </h2>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <label htmlFor="city-search" className="sr-only">
                Search city name
              </label>
              <input
                id="city-search"
                type="text"
                value={cityQuery}
                onChange={(e) => setCityQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleCitySearch();
                  }
                }}
                placeholder="Search city (e.g., Delhi, Lahore, Lucknow, Patna)"
                className="w-full rounded-xl border border-ink/25 bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink/50 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void handleCitySearch()}
                disabled={searchingCity}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-lime-400 px-4 py-2.5 text-sm font-semibold text-on-lime transition hover:brightness-95 disabled:opacity-60 sm:flex-initial"
              >
                {searchingCity ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Search className="h-4 w-4" aria-hidden="true" />
                )}
                Search
              </button>
              <button
                type="button"
                onClick={handleGeolocation}
                disabled={geoLoading}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-ink bg-surface px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-sky-100/50 disabled:opacity-60 sm:flex-initial"
              >
                {geoLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Navigation className="h-4 w-4" aria-hidden="true" />
                )}
                Near me
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-ink">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-sky-500" aria-hidden="true" />
            <span>
              Selected:{' '}
              <strong>
                {location.name}
                {location.admin1 ? `, ${location.admin1}` : ''}
                {location.country ? `, ${location.country}` : ''}
              </strong>{' '}
              <span className="font-mono text-ink/75">
                ({location.latitude.toFixed(2)}°, {location.longitude.toFixed(2)}°)
              </span>
            </span>
          </div>

          {locationError && (
            <p role="alert" className="text-xs font-medium text-ink bg-lime-100 border border-terracotta rounded-xl px-3 py-2">
              {locationError}
            </p>
          )}

          {cityResults.length > 0 && (
            <ul className="divide-y divide-ink/10 rounded-xl border border-ink/15 bg-page">
              {cityResults.map((item) => (
                <li key={`${item.latitude}-${item.longitude}-${item.name}`}>
                  <button
                    type="button"
                    onClick={() => {
                      setLocation(item);
                      setCityQuery(item.name);
                      setCityResults([]);
                    }}
                    className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-sm transition hover:bg-sky-100/50"
                  >
                    <span className="font-medium text-ink">
                      {item.name}
                      {item.admin1 ? `, ${item.admin1}` : ''}
                      {item.country ? ` (${item.country})` : ''}
                    </span>
                    <span className="font-mono text-xs text-ink/70">Select</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Members */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="eyebrow font-semibold text-ink/75">
              2. Family Members ({members.length})
            </h2>
            <button
              type="button"
              onClick={addMember}
              className="inline-flex items-center gap-1 rounded-full border border-ink bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:bg-sky-100/50"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add member
            </button>
          </div>

          <div className="space-y-3">
            {members.map((member, index) => (
              <div
                key={member.id}
                className="rounded-xl border border-ink/15 bg-page p-3.5 space-y-3"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-center">
                  <div className="sm:col-span-6">
                    <label
                      htmlFor={`member-name-${member.id}`}
                      className="block text-xs font-medium text-ink/75 mb-1"
                    >
                      Name
                    </label>
                    <input
                      id={`member-name-${member.id}`}
                      type="text"
                      value={member.name}
                      onChange={(e) => updateMember(member.id, { name: e.target.value })}
                      placeholder={`Member ${index + 1}`}
                      className="w-full rounded-lg border border-ink/25 bg-surface px-3 py-1.5 text-sm text-ink focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-5">
                    <label
                      htmlFor={`member-age-${member.id}`}
                      className="block text-xs font-medium text-ink/75 mb-1"
                    >
                      Age group
                    </label>
                    <select
                      id={`member-age-${member.id}`}
                      value={member.ageGroup}
                      onChange={(e) =>
                        updateMember(member.id, { ageGroup: e.target.value as AgeGroup })
                      }
                      className="w-full rounded-lg border border-ink/25 bg-surface px-3 py-1.5 text-sm text-ink focus:border-sky-500 focus:outline-none"
                    >
                      <option value="child">Child (&lt; 14 yrs)</option>
                      <option value="adult">Adult</option>
                      <option value="senior">Senior (60+ yrs)</option>
                    </select>
                  </div>
                  <div className="flex justify-end sm:col-span-1 sm:pt-5">
                    <button
                      type="button"
                      onClick={() => removeMember(member.id)}
                      disabled={members.length <= 1}
                      aria-label={`Remove ${member.name}`}
                      className="rounded-full p-1.5 text-ink/60 transition hover:bg-lime-100 hover:text-terracotta disabled:opacity-30"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-4 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
                    <input
                      type="checkbox"
                      checked={member.asthma}
                      onChange={(e) => updateMember(member.id, { asthma: e.target.checked })}
                      className="h-4 w-4 rounded border-ink/30 text-olive accent-olive focus:ring-lime-400"
                    />
                    Asthma / sensitive airways
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
                    <input
                      type="checkbox"
                      checked={member.pregnancy}
                      onChange={(e) => updateMember(member.id, { pregnancy: e.target.checked })}
                      className="h-4 w-4 rounded border-ink/30 text-olive accent-olive focus:ring-lime-400"
                    />
                    Pregnancy
                  </label>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Commute */}
        <div className="space-y-3">
          <h2 className="eyebrow font-semibold text-ink/75">
            3. Primary Commute Mode
          </h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {COMMUTE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setCommuteMode(opt.value)}
                aria-pressed={commuteMode === opt.value}
                className={`rounded-full border px-3 py-2 text-xs font-semibold transition ${
                  commuteMode === opt.value
                    ? 'border-lime-400 bg-lime-400 text-on-lime'
                    : 'border-ink/25 bg-surface text-ink hover:bg-sky-100/40'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Home profile */}
        <div className="space-y-4">
          <h2 className="eyebrow font-semibold text-ink/75">
            4. Home Profile
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="home-rooms" className="block text-xs font-medium text-ink/75 mb-1">
                Rooms in home
              </label>
              <input
                id="home-rooms"
                type="number"
                min={1}
                max={10}
                value={rooms}
                onChange={(e) => setRooms(Number(e.target.value) || 1)}
                className="w-full rounded-xl border border-ink/25 bg-surface px-3 py-2 text-sm text-ink focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="home-windows"
                className="block text-xs font-medium text-ink/75 mb-1"
              >
                Windows habit
              </label>
              <select
                id="home-windows"
                value={windowHabit}
                onChange={(e) => setWindowHabit(e.target.value as WindowHabit)}
                className="w-full rounded-xl border border-ink/25 bg-surface px-3 py-2 text-sm text-ink focus:border-sky-500 focus:outline-none"
              >
                {WINDOW_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="home-fuel" className="block text-xs font-medium text-ink/75 mb-1">
                Cooking fuel
              </label>
              <select
                id="home-fuel"
                value={cookingFuel}
                onChange={(e) => setCookingFuel(e.target.value as CookingFuel)}
                className="w-full rounded-xl border border-ink/25 bg-surface px-3 py-2 text-sm text-ink focus:border-sky-500 focus:outline-none"
              >
                {FUEL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-5 pt-1">
            <label className="inline-flex items-center gap-2 text-sm text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={hasPurifier}
                onChange={(e) => setHasPurifier(e.target.checked)}
                className="h-4 w-4 rounded border-ink/30 text-olive accent-olive focus:ring-lime-400"
              />
              HEPA air purifier at home
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={usesIncenseOrCoil}
                onChange={(e) => setUsesIncenseOrCoil(e.target.checked)}
                className="h-4 w-4 rounded border-ink/30 text-olive accent-olive focus:ring-lime-400"
              />
              Daily incense / mosquito coil
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-ink/10 pt-4">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-full border border-ink bg-surface px-5 py-2.5 text-sm font-semibold text-ink hover:bg-sky-100/50"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            className="rounded-full bg-lime-400 px-6 py-2.5 text-sm font-semibold text-on-lime shadow-sm transition hover:brightness-95 focus:outline-none focus:ring-2 focus:ring-lime-400 focus:ring-offset-2"
          >
            Save &amp; View Dashboard
          </button>
        </div>
      </form>
    </section>
  );
}
