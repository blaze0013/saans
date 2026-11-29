import { useCallback, useEffect, useState } from 'react';
import { Activity, Home, Sparkles, Users } from 'lucide-react';
import type { AirQualityBundle, DailyBreathLog, HouseholdProfile, IndoorConfig } from './types/saans';
import {
  createDemoSeedLogs,
  getTodayDateKey,
  loadBreathLogs,
  loadDemoMode,
  loadHouseholdProfile,
  loadTwinConfig,
  saveBreathLogs,
  saveDemoMode,
  saveHouseholdProfile,
  saveTwinConfig,
} from './services/storage';
import { DEMO_HOUSEHOLD, getDemoAirQuality } from './services/demoData';
import { fetchAirQualityAndWeather } from './services/openMeteo';
import { buildDefaultIndoorConfig } from './engine/indoorModel';
import { Header } from './components/Header';
import { OnboardingWizard } from './components/OnboardingWizard';
import { Dashboard } from './components/Dashboard';
import { HomeAirTwin } from './components/HomeAirTwin';
import { AiCoachPanel } from './components/AiCoachPanel';
import { AskSaans } from './components/AskSaans';
import { BlockBrief } from './components/BlockBrief';
import { BreathTracker } from './components/BreathTracker';
import { DemoWalkthrough, type SaansTab } from './components/DemoWalkthrough';

export function App() {
  const todayKey = getTodayDateKey();
  const [profile, setProfile] = useState<HouseholdProfile | null>(() => loadHouseholdProfile());
  const [demoMode, setDemoMode] = useState<boolean>(() => loadDemoMode());
  const [editingSetup, setEditingSetup] = useState<boolean>(() => loadHouseholdProfile() === null);
  const [activeTab, setActiveTab] = useState<SaansTab>('overview');
  const [walkthroughDismissed, setWalkthroughDismissed] = useState<boolean>(false);

  const [breathLogs, setBreathLogs] = useState<DailyBreathLog[]>(() => {
    const existing = loadBreathLogs();
    if (existing.length === 0 && loadDemoMode()) {
      const seeded = createDemoSeedLogs(getTodayDateKey());
      saveBreathLogs(seeded);
      return seeded;
    }
    return existing;
  });

  const [twinConfig, setTwinConfig] = useState<IndoorConfig>(() => {
    const savedTwin = loadTwinConfig();
    if (savedTwin) return savedTwin;
    const savedProfile = loadHouseholdProfile() ?? DEMO_HOUSEHOLD;
    return buildDefaultIndoorConfig(savedProfile.home);
  });

  const [airData, setAirData] = useState<AirQualityBundle | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const loadAirData = useCallback(
    async (targetProfile: HouseholdProfile, useDemo: boolean) => {
      if (useDemo) {
        setAirData(getDemoAirQuality());
        setError(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const live = await fetchAirQualityAndWeather(targetProfile.location);
        setAirData(live);
      } catch {
        setAirData(getDemoAirQuality());
        setError('Live Open-Meteo fetch failed—showing bundled sample data as fallback.');
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (profile && !editingSetup) {
      void loadAirData(profile, demoMode);
    }
  }, [profile, demoMode, editingSetup, loadAirData]);

  function handleToggleDemoMode() {
    const next = !demoMode;
    setDemoMode(next);
    saveDemoMode(next);
    if (next) {
      setWalkthroughDismissed(false);
      if (breathLogs.length === 0) {
        const seeded = createDemoSeedLogs(todayKey);
        setBreathLogs(seeded);
        saveBreathLogs(seeded);
      }
      if (!profile) {
        setProfile(DEMO_HOUSEHOLD);
        saveHouseholdProfile(DEMO_HOUSEHOLD);
        const defaultTwin = buildDefaultIndoorConfig(DEMO_HOUSEHOLD.home);
        setTwinConfig(defaultTwin);
        saveTwinConfig(defaultTwin);
        setEditingSetup(false);
      }
    }
  }

  function handleOnboardingComplete(nextProfile: HouseholdProfile, useDemo: boolean) {
    setProfile(nextProfile);
    saveHouseholdProfile(nextProfile);
    const defaultTwin = buildDefaultIndoorConfig(nextProfile.home);
    setTwinConfig(defaultTwin);
    saveTwinConfig(defaultTwin);
    if (useDemo !== demoMode) {
      setDemoMode(useDemo);
      saveDemoMode(useDemo);
    }
    if (useDemo) {
      setWalkthroughDismissed(false);
      if (breathLogs.length === 0) {
        const seeded = createDemoSeedLogs(todayKey);
        setBreathLogs(seeded);
        saveBreathLogs(seeded);
      }
    }
    setEditingSetup(false);
  }

  function handleChangeTwin(next: IndoorConfig) {
    setTwinConfig(next);
    saveTwinConfig(next);
  }

  function handleUpdateTodayLog(nextCompletedIds: string[], savedUg: number) {
    setBreathLogs((prev) => {
      const filtered = prev.filter((l) => l.date !== todayKey);
      const updated =
        nextCompletedIds.length > 0
          ? [...filtered, { date: todayKey, completedActionIds: nextCompletedIds, savedUg }]
          : filtered;
      saveBreathLogs(updated);
      return updated;
    });
  }

  return (
    <div className="min-h-screen bg-page text-ink">
      <Header
        demoMode={demoMode}
        onToggleDemoMode={handleToggleDemoMode}
        hasProfile={profile !== null}
        onEditSetup={() => setEditingSetup(true)}
        isOffline={isOffline}
      />

      <main className="mx-auto max-w-5xl px-4 py-5 sm:px-6">
        {editingSetup || !profile ? (
          <OnboardingWizard
            initialProfile={profile}
            onComplete={handleOnboardingComplete}
            onCancel={profile ? () => setEditingSetup(false) : undefined}
          />
        ) : (
          <div className="space-y-5">
            {demoMode && !walkthroughDismissed && (
              <DemoWalkthrough
                activeTab={activeTab}
                onSelectTab={setActiveTab}
                onDismiss={() => setWalkthroughDismissed(true)}
              />
            )}

            <nav aria-label="Workspace views" className="no-print flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                aria-current={activeTab === 'overview' ? 'page' : undefined}
                className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition ${
                  activeTab === 'overview'
                    ? 'border-lime-400 bg-lime-400 text-on-lime shadow-sm'
                    : 'border-ink bg-surface text-ink hover:bg-sky-100/50'
                }`}
              >
                <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                Daily Overview
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('twin')}
                aria-current={activeTab === 'twin' ? 'page' : undefined}
                className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition ${
                  activeTab === 'twin'
                    ? 'border-lime-400 bg-lime-400 text-on-lime shadow-sm'
                    : 'border-ink bg-surface text-ink hover:bg-sky-100/50'
                }`}
              >
                <Home className="h-3.5 w-3.5" aria-hidden="true" />
                Home Air Twin
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('coach')}
                aria-current={activeTab === 'coach' ? 'page' : undefined}
                className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition ${
                  activeTab === 'coach'
                    ? 'border-lime-400 bg-lime-400 text-on-lime shadow-sm'
                    : 'border-ink bg-surface text-ink hover:bg-sky-100/50'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                AI Plan &amp; Ask Saans
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('community')}
                aria-current={activeTab === 'community' ? 'page' : undefined}
                className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition ${
                  activeTab === 'community'
                    ? 'border-lime-400 bg-lime-400 text-on-lime shadow-sm'
                    : 'border-ink bg-surface text-ink hover:bg-sky-100/50'
                }`}
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                Community &amp; Tracker
              </button>
            </nav>

            {activeTab === 'overview' || !airData ? (
              <Dashboard
                profile={profile}
                airData={airData}
                twinConfig={twinConfig}
                loading={loading}
                error={error}
                onRefresh={() => void loadAirData(profile, demoMode)}
                onEnableDemo={() => {
                  setDemoMode(true);
                  saveDemoMode(true);
                }}
                onEditSetup={() => setEditingSetup(true)}
                onOpenTwin={() => setActiveTab('twin')}
              />
            ) : activeTab === 'twin' ? (
              <HomeAirTwin
                profile={profile}
                airData={airData}
                twinConfig={twinConfig}
                onChangeTwin={handleChangeTwin}
              />
            ) : activeTab === 'coach' ? (
              <div className="space-y-5">
                <AiCoachPanel
                  profile={profile}
                  airData={airData}
                  twinConfig={twinConfig}
                  demoMode={demoMode}
                />
                <AskSaans
                  profile={profile}
                  airData={airData}
                  twinConfig={twinConfig}
                  demoMode={demoMode}
                />
              </div>
            ) : (
              <div className="space-y-5">
                <BlockBrief
                  profile={profile}
                  airData={airData}
                  twinConfig={twinConfig}
                />
                <BreathTracker
                  profile={profile}
                  airData={airData}
                  twinConfig={twinConfig}
                  logs={breathLogs}
                  todayKey={todayKey}
                  onUpdateTodayLog={handleUpdateTodayLog}
                />
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
