import { BIO_FONT_OPTIONS } from '../../text-styles';
import type { BioTextStyle, BioTextStyleSlot, BioTextStyles } from '../../types';

const SLOTS: { key: BioTextStyleSlot; label: string; hint: string }[] = [
  { key: 'title', label: 'Título', hint: 'El nombre del negocio.' },
  { key: 'description', label: 'Descripción', hint: 'El texto debajo del nombre.' },
  { key: 'text', label: 'Texto secundario', hint: 'La ciudad y textos chicos.' },
  { key: 'links', label: 'Botones', hint: 'El texto de los enlaces.' },
];

interface BioTextStyleFieldsProps {
  styles: BioTextStyles;
  onChange: (styles: BioTextStyles) => void;
}

function cleanStyle(style: BioTextStyle): BioTextStyle {
  return Object.fromEntries(
    Object.entries(style).filter(([, value]) => value !== '' && value !== undefined && value !== null)
  ) as BioTextStyle;
}

export function BioTextStyleFields({ styles, onChange }: BioTextStyleFieldsProps) {
  const update = (slot: BioTextStyleSlot, patch: Partial<BioTextStyle>) => {
    const next = { ...styles, [slot]: cleanStyle({ ...styles[slot], ...patch }) };
    if (Object.keys(next[slot] || {}).length === 0) delete next[slot];
    onChange(next);
  };

  return (
    <div className="space-y-3">
      <div>
        <label className="text-sm font-medium">Tipografía</label>
        <p className="text-xs text-muted-foreground">
          Elegí fuente, tamaño, negrita y cursiva. En Automático se usa el estilo actual.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-3">
        {SLOTS.map(slot => {
          const style = styles[slot.key] || {};
          const isAuto = Object.keys(style).length === 0;
          return (
            <div key={slot.key} className="space-y-2 rounded-xl border bg-muted/20 p-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <label className="text-xs font-medium text-foreground">{slot.label}</label>
                  <p className="text-[11px] text-muted-foreground">{slot.hint}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = { ...styles };
                    delete next[slot.key];
                    onChange(next);
                  }}
                  disabled={isAuto}
                  className="text-[11px] text-primary hover:underline disabled:text-muted-foreground/50 disabled:no-underline disabled:cursor-default"
                >
                  Automático
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-muted-foreground">Fuente</span>
                  <select
                    value={style.fontFamily || ''}
                    onChange={e => update(slot.key, { fontFamily: e.target.value })}
                    className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
                  >
                    {BIO_FONT_OPTIONS.map(option => (
                      <option key={option.label} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-muted-foreground">Tamaño</span>
                  <input
                    type="number"
                    min={8}
                    max={160}
                    placeholder="Auto"
                    value={style.fontSize ?? ''}
                    onChange={e => update(slot.key, { fontSize: e.target.value ? Number(e.target.value) : undefined })}
                    className="h-8 w-16 rounded-lg border border-input bg-background px-2 text-xs"
                  />
                  <span className="text-[11px] text-muted-foreground">px</span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-muted-foreground">Peso</span>
                  <select
                    value={style.fontWeight || ''}
                    onChange={e => update(slot.key, { fontWeight: e.target.value })}
                    className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
                  >
                    <option value="">Auto</option>
                    <option value="300">Liviana</option>
                    <option value="400">Normal</option>
                    <option value="500">Media</option>
                    <option value="600">Semi negrita</option>
                    <option value="700">Negrita</option>
                    <option value="800">Extra negrita</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => update(slot.key, { italic: style.italic ? undefined : true })}
                  aria-pressed={!!style.italic}
                  className={`h-8 rounded-lg border px-3 text-xs italic transition-colors ${
                    style.italic
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-input bg-background text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Cursiva
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
