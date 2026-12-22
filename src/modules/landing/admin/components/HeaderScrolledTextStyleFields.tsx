import { ColorField } from '../../../../components/ui/color-field';
import type { LandingTheme } from '../../types';

type Slot = 'title' | 'subtitle' | 'text';

interface HeaderScrolledTextStyleFieldsProps {
  theme: LandingTheme;
  updateTheme: (k: string, v: string) => void;
  colorFallbacks: Record<Slot, string>;
}

const SLOTS: {
  slot: Slot;
  label: string;
  colorKey: string;
  sizeKey: string;
  baseKey: string;
  topBaseKey: string;
  hint: string;
}[] = [
  {
    slot: 'title',
    label: 'Título',
    colorKey: 'header_scrolled_title_color',
    sizeKey: 'header_scrolled_title_size',
    baseKey: 'header_scrolled_title',
    topBaseKey: 'header_title',
    hint: 'El título del logo en el menú.',
  },
  {
    slot: 'subtitle',
    label: 'Subtítulo',
    colorKey: 'header_scrolled_subtitle_color',
    sizeKey: 'header_scrolled_subtitle_size',
    baseKey: 'header_scrolled_subtitle',
    topBaseKey: 'header_subtitle',
    hint: 'La descripción debajo del título del logo.',
  },
  {
    slot: 'text',
    label: 'Texto',
    colorKey: 'header_scrolled_text_color',
    sizeKey: 'header_scrolled_text_size',
    baseKey: 'header_scrolled_text',
    topBaseKey: 'header_text',
    hint: 'Los links del menú.',
  },
];

export function HeaderScrolledTextStyleFields({
  theme, updateTheme, colorFallbacks,
}: HeaderScrolledTextStyleFieldsProps) {
  const values = theme as unknown as Record<string, string | undefined>;

  return (
    <div className="grid grid-cols-1 gap-3">
      {SLOTS.map(slot => {
        const color = values[slot.colorKey] || '';
        const size = values[slot.sizeKey] || '';
        const weight = values[`${slot.baseKey}_weight`] || '';
        const italic = values[`${slot.baseKey}_italic`] || '';
        const transform = values[`${slot.baseKey}_transform`] || '';
        const topSize = values[`${slot.topBaseKey}_size`] || '';
        const isAuto = !color && !size && !weight && !italic && !transform;
        const effectiveColor = color || colorFallbacks[slot.slot] || '#000000';

        return (
          <div key={slot.slot} className="space-y-1 rounded-xl border bg-muted/20 p-3">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-medium text-foreground">{slot.label}</label>
              <button
                type="button"
                onClick={() => {
                  updateTheme(slot.colorKey, '');
                  updateTheme(slot.sizeKey, '');
                  updateTheme(`${slot.baseKey}_weight`, '');
                  updateTheme(`${slot.baseKey}_italic`, '');
                  updateTheme(`${slot.baseKey}_transform`, '');
                }}
                disabled={isAuto}
                className="text-[11px] text-primary hover:underline disabled:text-muted-foreground/50 disabled:no-underline disabled:cursor-default"
              >
                Automático
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-muted-foreground">Tamaño</span>
                <input
                  type="number"
                  min={8}
                  max={160}
                  placeholder={topSize || 'Auto'}
                  value={size}
                  onChange={e => updateTheme(slot.sizeKey, e.target.value)}
                  className="h-8 w-16 rounded-lg border border-input bg-background px-2 text-xs"
                  aria-label={`Tamaño de ${slot.label} al hacer scroll`}
                />
                <span className="text-[11px] text-muted-foreground">px</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-muted-foreground">Color</span>
                <ColorField
                  value={effectiveColor}
                  fallback={effectiveColor}
                  placeholder={colorFallbacks[slot.slot] || '#000000'}
                  onChange={v => updateTheme(slot.colorKey, v)}
                  inputReadOnly={!color}
                  swatchClassName="h-7 w-7"
                  inputClassName={`h-8 w-28 font-mono text-xs ${color ? '' : 'opacity-60'}`}
                  ariaLabel={`Color de ${slot.label} al hacer scroll`}
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-muted-foreground">Peso</span>
                <select
                  value={weight}
                  onChange={e => updateTheme(`${slot.baseKey}_weight`, e.target.value)}
                  className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
                  aria-label={`Peso de ${slot.label} al hacer scroll`}
                >
                  <option value="">Auto</option>
                  <option value="400">Normal</option>
                  <option value="600">Semi negrita</option>
                  <option value="700">Negrita</option>
                </select>
              </div>
              <button
                type="button"
                onClick={() => updateTheme(`${slot.baseKey}_italic`, italic ? '' : 'italic')}
                aria-pressed={italic === 'italic'}
                className={`h-8 rounded-lg border px-3 text-xs italic transition-colors ${
                  italic === 'italic'
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-input bg-background text-muted-foreground hover:text-foreground'
                }`}
              >
                Cursiva
              </button>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-muted-foreground">Letra</span>
                <select
                  value={transform}
                  onChange={e => updateTheme(`${slot.baseKey}_transform`, e.target.value)}
                  className="h-8 rounded-lg border border-input bg-background px-2 text-xs"
                  aria-label={`Mayúsculas de ${slot.label} al hacer scroll`}
                >
                  <option value="">Auto</option>
                  <option value="uppercase">MAYÚSCULAS</option>
                  <option value="lowercase">minúsculas</option>
                </select>
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground leading-snug">
              {isAuto ? `Automático: usa el tamaño y estilo de Arriba. ${slot.hint}` : slot.hint}
            </p>
          </div>
        );
      })}
    </div>
  );
}
