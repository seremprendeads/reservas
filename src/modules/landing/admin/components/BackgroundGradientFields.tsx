import { ColorField } from '../../../../components/ui/color-field';

interface BackgroundGradientFieldsProps {
  enabled: boolean;
  from: string;
  mid: string;
  to: string;
  angle: number;
  fallback: string;
  onChange: (patch: { enabled?: boolean; from?: string; mid?: string; to?: string; angle?: number; reset?: boolean }) => void;
  hasImage?: boolean;
  title?: string;
}

/** Controles de degradado de fondo (mismos criterios que el degradado del título). */
export function BackgroundGradientFields({
  enabled, from, mid, to, angle, fallback, onChange, hasImage, title = 'Degradado de fondo',
}: BackgroundGradientFieldsProps) {
  const safeFallback = fallback.startsWith('#') ? fallback : '#ffffff';
  const fromColor = from || safeFallback;
  const toColor = to || safeFallback;
  const preview = `linear-gradient(${angle}deg, ${fromColor} 0%, ${mid ? `${mid} 50%, ` : ''}${toColor} 100%)`;

  return (
    <div className="mt-3 rounded-xl border border-input/60 p-3 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
          <input
            type="checkbox"
            checked={enabled}
            onChange={e => onChange({ enabled: e.target.checked })}
            className="h-4 w-4 accent-primary"
          />
          {title}
        </label>
        {enabled && (
          <button
            type="button"
            onClick={() => onChange({ reset: true })}
            className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2"
          >
            Quitar degradado
          </button>
        )}
      </div>
      {hasImage && (
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          Hay una imagen de fondo cargada: el degradado se aplica solo si quitás la imagen.
        </p>
      )}
      {enabled && (
        <>
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-1.5">
              <label className="text-xs text-muted-foreground">Desde</label>
              <ColorField
                value={from}
                fallback={safeFallback}
                placeholder={safeFallback}
                onChange={v => onChange({ from: v })}
                swatchClassName="h-7 w-7"
                showInput={false}
                ariaLabel="Color inicial del degradado"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <label className="text-xs text-muted-foreground">Medio</label>
              <ColorField
                value={mid}
                fallback={safeFallback}
                placeholder={safeFallback}
                onChange={v => onChange({ mid: v })}
                swatchClassName="h-7 w-7"
                showInput={false}
                ariaLabel="Color central del degradado"
              />
              {mid && (
                <button
                  type="button"
                  onClick={() => onChange({ mid: '' })}
                  className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2"
                >
                  Quitar
                </button>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <label className="text-xs text-muted-foreground">Hasta</label>
              <ColorField
                value={to}
                fallback={safeFallback}
                placeholder={safeFallback}
                onChange={v => onChange({ to: v })}
                swatchClassName="h-7 w-7"
                showInput={false}
                ariaLabel="Color final del degradado"
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs text-muted-foreground">Ángulo</label>
            <input
              type="range"
              min={0}
              max={360}
              value={angle}
              onChange={e => onChange({ angle: Number(e.target.value) })}
              className="flex-1"
            />
            <input
              type="number"
              min={0}
              max={360}
              value={angle}
              onChange={e => onChange({ angle: e.target.value === '' ? 0 : Number(e.target.value) })}
              className="h-8 w-16 rounded-lg border border-input bg-background px-2 text-xs"
            />
            <span className="text-xs text-muted-foreground">°</span>
          </div>
          <div className="h-7 rounded-lg border border-border/50" style={{ backgroundImage: preview }} />
        </>
      )}
    </div>
  );
}
