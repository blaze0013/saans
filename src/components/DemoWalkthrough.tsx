import { Compass, X } from 'lucide-react';

export type SaansTab = 'overview' | 'twin' | 'coach' | 'community';

interface DemoWalkthroughProps {
  activeTab: SaansTab;
  onSelectTab: (tab: SaansTab) => void;
  onDismiss: () => void;
}

const STEPS: Array<{ tab: SaansTab; label: string; hint: string }> = [
  { tab: 'overview', label: '1. Budget & Windows', hint: 'Check AQI & best 2h window' },
  { tab: 'twin', label: '2. Home Air Twin', hint: 'Test purifier & windows' },
  { tab: 'coach', label: '3. AI Plan & Ask', hint: 'Routine & grounded Q&A' },
  { tab: 'community', label: '4. Block Brief & Streak', hint: 'Share society notice' },
];

export function DemoWalkthrough({
  activeTab,
  onSelectTab,
  onDismiss,
}: DemoWalkthroughProps) {
  return (
    <aside
      aria-label="Demo mode walkthrough"
      className="no-print rounded-2xl border border-sky-300/60 bg-sky-100/70 px-4 py-3 text-xs text-ink"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-bold">
          <Compass className="h-4 w-4 text-sky-500 shrink-0" aria-hidden="true" />
          <span className="eyebrow font-semibold">Demo Mode Walkthrough (Delhi Winter Smog Sample)</span>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss demo walkthrough"
          className="rounded-full p-1 text-ink hover:bg-surface/70"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {STEPS.map((s) => {
          const active = activeTab === s.tab;
          return (
            <button
              key={s.tab}
              type="button"
              onClick={() => onSelectTab(s.tab)}
              className={`rounded-xl border px-3 py-2 text-left transition ${
                active
                  ? 'border-on-lime/20 bg-lime-400 text-on-lime'
                  : 'border-ink/15 bg-surface text-ink hover:bg-lime-100/60'
              }`}
            >
              <div className="font-bold">{s.label}</div>
              <div className={`text-[11px] ${active ? 'text-on-lime/80' : 'text-ink/75'}`}>
                {s.hint}
              </div>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
