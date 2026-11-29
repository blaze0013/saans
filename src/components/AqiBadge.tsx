import { US_AQI_BANDS, getAqiBand } from '../engine/aqi';

interface AqiBadgeProps {
  usAqi: number;
  showScale?: boolean;
}

const RESTYLE_AQI_STYLES: Record<string, { hex: string; badgeClass: string }> = {
  Good: { hex: '#BFF26B', badgeClass: 'bg-aqi-good text-ink border-ink/20' },
  Moderate: { hex: '#F2D56B', badgeClass: 'bg-aqi-moderate text-ink border-ink/20' },
  'Unhealthy for Sensitive Groups': {
    hex: '#E8923F',
    badgeClass: 'bg-aqi-usg text-ink border-ink/20',
  },
  Unhealthy: { hex: '#CA5A32', badgeClass: 'bg-aqi-unhealthy text-ink border-ink/25' },
  'Very Unhealthy': {
    hex: '#8E3A5C',
    badgeClass: 'bg-aqi-very-unhealthy text-white border-aqi-very-unhealthy',
  },
  Hazardous: { hex: '#5B1A2E', badgeClass: 'bg-aqi-hazardous text-white border-aqi-hazardous' },
};

export function AqiBadge({ usAqi, showScale = false }: AqiBadgeProps) {
  const band = getAqiBand(usAqi);
  const style = RESTYLE_AQI_STYLES[band.label] ?? RESTYLE_AQI_STYLES.Hazardous;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <div
          className={`inline-flex items-baseline gap-2 rounded-2xl border px-4 py-2.5 shadow-sm ${style.badgeClass}`}
        >
          <span className="text-3xl font-extrabold tabular-nums">{Math.round(usAqi)}</span>
          <span className="font-mono text-xs font-medium uppercase tracking-wider">US AQI</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">{band.label}</p>
          <p className="text-xs leading-relaxed text-ink/75">{band.guidance}</p>
        </div>
      </div>

      {showScale && (
        <div aria-label="US AQI color scale from Good to Hazardous" className="space-y-1.5">
          <div className="grid grid-cols-6 gap-1 overflow-hidden rounded-lg">
            {US_AQI_BANDS.map((item) => {
              const active = item.label === band.label;
              const itemStyle = RESTYLE_AQI_STYLES[item.label] ?? RESTYLE_AQI_STYLES.Hazardous;
              return (
                <div
                  key={item.label}
                  className={`h-2.5 transition-opacity ${active ? 'ring-2 ring-ink ring-offset-1' : 'opacity-85'}`}
                  style={{ backgroundColor: itemStyle.hex }}
                  title={`${item.label} (${item.min}-${item.max})`}
                />
              );
            })}
          </div>
          <div className="flex justify-between font-mono text-[10px] font-medium text-ink/75">
            <span>0 Good</span>
            <span>100 Mod</span>
            <span>200 Unhealthy</span>
            <span>301+ Haz</span>
          </div>
        </div>
      )}
    </div>
  );
}
