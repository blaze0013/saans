import { Wind, SlidersHorizontal, Sparkles } from 'lucide-react';

interface HeaderProps {
  demoMode: boolean;
  onToggleDemoMode: () => void;
  hasProfile: boolean;
  onEditSetup: () => void;
  isOffline: boolean;
}

export function Header({
  demoMode,
  onToggleDemoMode,
  hasProfile,
  onEditSetup,
  isOffline,
}: HeaderProps) {
  return (
    <header className="no-print sticky top-0 z-30 border-b border-ink/15 bg-gradient-to-b from-sky-500 to-sky-300 shadow-sm">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5 min-w-0 rounded-2xl bg-ink/25 px-3 py-1.5 backdrop-blur-[2px]">
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-lime-400 text-on-lime shadow-sm"
            aria-hidden="true"
          >
            <Wind className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold tracking-tight text-white">Saans</span>
              {isOffline && (
                <span className="rounded-full border border-terracotta bg-lime-100 px-2.5 py-0.5 font-mono text-[11px] font-medium text-ink">
                  Offline
                </span>
              )}
            </div>
            <p className="truncate text-xs text-white/95">
              Know what you breathe. Change what you inhale.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleDemoMode}
            aria-pressed={demoMode}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-lime-400 focus:ring-offset-1 ${
              demoMode
                ? 'bg-lime-400 text-on-lime'
                : 'border border-ink bg-surface text-ink hover:bg-sky-100/50'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Demo Mode: {demoMode ? 'On' : 'Off'}</span>
          </button>

          {hasProfile && (
            <button
              type="button"
              onClick={onEditSetup}
              className="inline-flex items-center gap-1.5 rounded-full border border-ink bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:bg-sky-100/50 focus:outline-none focus:ring-2 focus:ring-lime-400 focus:ring-offset-1"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Household</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
