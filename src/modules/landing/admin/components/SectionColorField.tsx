import { ColorField } from '../../../../components/ui/color-field';
import type { LandingTheme } from '../../types';
import { SectionGradientFields } from './SectionGradientFields';

interface SectionColorFieldProps {
  label: string;
  value: string;
  fallback: string;
  onChange: (v: string) => void;
  description?: string;
  allowAuto?: boolean;
  /** Base de las claves de degradado en el theme (ej. "about_bg"). Activa el control de degradado. */
  gradientBase?: string;
  theme?: LandingTheme;
  updateTheme?: (k: string, v: string) => void;
  hasImage?: boolean;
}

/**
 * Control de color de una sección (fondo o tarjetas). Se usa dentro de la
 * pestaña de cada sección para que el negocio ajuste sus colores sin tener
 * que ir a Diseño. Si el valor está vacío se muestra el color por defecto.
 */
export function SectionColorField({
  label, value, fallback, onChange, description, allowAuto, gradientBase, theme, updateTheme, hasImage,
}: SectionColorFieldProps) {
  const effective = value || fallback;

  return (
    <div>
      <label className="text-sm font-medium text-foreground">{label}</label>
      {description && (
        <p className="text-xs text-muted-foreground mb-2">{description}</p>
      )}
      <div className="flex items-center gap-2">
        <ColorField
          value={effective}
          fallback={fallback || '#000000'}
          placeholder="#000000"
          onChange={onChange}
          swatchClassName="h-9 w-9"
          inputClassName="h-9 w-32 font-mono text-xs"
          ariaLabel={label}
        />
        <button
          type="button"
          onClick={() => onChange(allowAuto ? '' : fallback)}
          className="text-[11px] text-primary hover:underline"
        >
          Restablecer
        </button>
        {!value && (
          <span className="text-[11px] text-muted-foreground">Automático</span>
        )}
      </div>
      {gradientBase && theme && updateTheme && (
        <SectionGradientFields
          theme={theme}
          updateTheme={updateTheme}
          base={gradientBase}
          color={effective}
          hasImage={hasImage}
        />
      )}
    </div>
  );
}
