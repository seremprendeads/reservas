import { AlertCircle, Link2 } from 'lucide-react';
import { Separator } from '../../../../components/ui/separator';
import type { LandingSections } from '../../types';
import { DEFAULT_SECTIONS } from '../../config';
import { MAX_STYLESHEET_URL_LENGTH, getStylesheetUrlIssue } from '../../lib/custom-code';
import {
  DEFAULT_PATTERN_DOTS_COLOR,
  DEFAULT_PATTERN_GRID_COLOR,
  PATTERN_DOTS_CLASS,
  PATTERN_GRID_CLASS,
} from '../../lib/patterns';
import { SectionColorField } from '../components/SectionColorField';

interface AdvancedTabProps {
  sections: LandingSections;
  updateSection: (k: string, v: unknown) => void;
}

type ClassTarget =
  | 'header'
  | 'hero'
  | 'about'
  | 'about_text'
  | 'main_service'
  | 'secondary_services'
  | 'why_choose_us'
  | 'gallery'
  | 'banner'
  | 'shop_invite'
  | 'testimonials'
  | 'faq'
  | 'cta'
  | 'plans'
  | 'map'
  | 'popup'
  | 'footer';

const CLASS_TARGETS: { key: ClassTarget; label: string }[] = [
  { key: 'header', label: 'Menú / Encabezado' },
  { key: 'hero', label: 'Cabecera Presentación' },
  { key: 'about', label: 'Nosotros' },
  { key: 'about_text', label: 'Texto Nosotros' },
  { key: 'main_service', label: 'Servicio Principal' },
  { key: 'secondary_services', label: 'Servicios secundarios' },
  { key: 'why_choose_us', label: 'Por Qué Elegirnos' },
  { key: 'gallery', label: 'Galería' },
  { key: 'banner', label: 'Banner' },
  { key: 'shop_invite', label: 'Invitación Tienda' },
  { key: 'testimonials', label: 'Testimonios' },
  { key: 'faq', label: 'Preguntas frecuentes' },
  { key: 'cta', label: 'Llamada a la acción' },
  { key: 'plans', label: 'Planes' },
  { key: 'map', label: 'Mapa' },
  { key: 'popup', label: 'Popup de marketing' },
  { key: 'footer', label: 'Footer' },
];

function IssueMessage({ message }: { message: string }) {
  return (
    <p className="flex items-start gap-1.5 text-xs text-destructive leading-relaxed">
      <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
      <span>{message}</span>
    </p>
  );
}

export function AdvancedTab({ sections, updateSection }: AdvancedTabProps) {
  const advanced = sections.advanced ?? DEFAULT_SECTIONS.advanced;
  const urlIssue = getStylesheetUrlIssue(advanced.custom_css_url);

  const patchAdvanced = (changes: Partial<LandingSections['advanced']>) => {
    updateSection('advanced', { ...advanced, ...changes });
  };

  const togglePattern = (key: ClassTarget, patternClass: string, checked: boolean) => {
    const current = (sections[key]?.custom_class ?? '').trim().split(/\s+/).filter(Boolean);
    const rest = current.filter(token => token !== patternClass);
    const next = checked ? [...rest, patternClass] : rest;
    updateSection(key, { ...sections[key], custom_class: next.join(' ') });
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <SectionColorField
          label="Color de cuadrícula"
          value={advanced.pattern_grid_color}
          fallback={DEFAULT_PATTERN_GRID_COLOR}
          onChange={v => patchAdvanced({ pattern_grid_color: v })}
          description="Color de las líneas de .bg-cuadricula."
        />
        <SectionColorField
          label="Color de puntos"
          value={advanced.pattern_dots_color}
          fallback={DEFAULT_PATTERN_DOTS_COLOR}
          onChange={v => patchAdvanced({ pattern_dots_color: v })}
          description="Color de los puntos de .bg-puntos."
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="advanced-custom-css-url" className="flex items-center gap-1.5 text-sm font-medium text-foreground">
          <Link2 className="h-4 w-4" />
          Enlace a hoja de estilos externa (opcional)
        </label>
        <input
          id="advanced-custom-css-url"
          type="url"
          value={advanced.custom_css_url}
          onChange={e => patchAdvanced({ custom_css_url: e.target.value })}
          placeholder="https://ejemplo.com/estilos.css"
          className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
        {urlIssue ? (
          <IssueMessage message={urlIssue} />
        ) : (
          <p className="text-xs text-muted-foreground leading-relaxed">
            Se carga como <code>{'<link rel="stylesheet">'}</code> antes de la landing. Solo se aceptan
            URLs https:// (máximo {MAX_STYLESHEET_URL_LENGTH.toLocaleString('es-AR')} caracteres). La hoja
            externa se aplica tal cual: verificá que sus selectores no afecten el panel de administración.
          </p>
        )}
      </div>

      <Separator />

      <div className="space-y-4">
        <div>
          <h3 className="text-sm font-medium text-foreground">Patrones por sección</h3>
          <p className="text-xs text-muted-foreground leading-relaxed mt-1">
            Elegí si querés aplicar cuadrícula, puntos o ambos en cada sección. Los colores se
            ajustan arriba para toda la landing.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {CLASS_TARGETS.map(({ key, label }) => {
            const value = sections[key]?.custom_class ?? '';
            const tokens = value.trim().split(/\s+/).filter(Boolean);
            const hasGrid = tokens.includes(PATTERN_GRID_CLASS);
            const hasDots = tokens.includes(PATTERN_DOTS_CLASS);
            return (
              <div key={key} className="rounded-lg border border-border p-3 space-y-2">
                <p className="text-xs font-medium text-foreground">{label}</p>
                <div className="flex flex-wrap gap-4">
                  <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasGrid}
                      onChange={e => togglePattern(key, PATTERN_GRID_CLASS, e.target.checked)}
                      className="h-4 w-4 accent-primary"
                    />
                    Cuadrícula
                  </label>
                  <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasDots}
                      onChange={e => togglePattern(key, PATTERN_DOTS_CLASS, e.target.checked)}
                      className="h-4 w-4 accent-primary"
                    />
                    Puntos
                  </label>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

