import { AlertCircle, Code2, Link2 } from 'lucide-react';
import { Separator } from '../../../../components/ui/separator';
import type { LandingSections } from '../../types';
import { DEFAULT_SECTIONS } from '../../config';
import {
  MAX_CUSTOM_CSS_LENGTH,
  MAX_CUSTOM_CLASS_LENGTH,
  MAX_STYLESHEET_URL_LENGTH,
  getCssClassIssue,
  getCustomCssIssue,
  getStylesheetUrlIssue,
} from '../../lib/custom-code';

interface AdvancedTabProps {
  sections: LandingSections;
  updateSection: (k: string, v: unknown) => void;
}

type ClassTarget = 'gallery' | 'secondary_services' | 'faq';

const CLASS_TARGETS: { key: ClassTarget; label: string }[] = [
  { key: 'gallery', label: 'Galería' },
  { key: 'secondary_services', label: 'Servicios secundarios' },
  { key: 'faq', label: 'Preguntas frecuentes' },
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
  const cssIssue = getCustomCssIssue(advanced.custom_css);
  const urlIssue = getStylesheetUrlIssue(advanced.custom_css_url);

  const patchAdvanced = (changes: Partial<LandingSections['advanced']>) => {
    updateSection('advanced', { ...advanced, ...changes });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-2 rounded-lg border border-primary/20 bg-primary/5 p-3">
        <Code2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
        <p className="text-xs text-muted-foreground leading-relaxed">
          Modo avanzado para aplicar efectos con CSS propio. Las reglas se aplican solo a esta landing
          (se acotan automáticamente al contenedor) y no se permite JavaScript, <code>@import</code> ni funciones{' '}
          <code>url()</code>.
        </p>
      </div>

      <div className="space-y-2">
        <label htmlFor="advanced-custom-css" className="block text-sm font-medium text-foreground">
          CSS personalizado
        </label>
        <textarea
          id="advanced-custom-css"
          rows={10}
          spellCheck={false}
          value={advanced.custom_css}
          onChange={e => patchAdvanced({ custom_css: e.target.value })}
          placeholder={'.bg-cuadricula {\n  background-color: #111111;\n}\n\n.bg-puntos {\n  background-color: #242424;\n}'}
          className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 resize-y"
        />
        {cssIssue ? (
          <IssueMessage message={cssIssue} />
        ) : (
          <p className="text-xs text-muted-foreground leading-relaxed">
            Máximo {MAX_CUSTOM_CSS_LENGTH.toLocaleString('es-AR')} caracteres. Definí tus clases acá y
            asignalas a una sección más abajo.
          </p>
        )}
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
          <h3 className="text-sm font-medium text-foreground">Clases CSS por sección</h3>
          <p className="text-xs text-muted-foreground leading-relaxed mt-1">
            Asigná una o más clases separadas por espacio. Cuando una sección tiene una clase propia,
            se deja de aplicar su color de fondo para que el CSS pueda controlarlo.
          </p>
        </div>

        {CLASS_TARGETS.map(({ key, label }) => {
          const value = sections[key]?.custom_class ?? '';
          const issue = getCssClassIssue(value);
          const inputId = `advanced-class-${key}`;
          return (
            <div key={key} className="space-y-1.5">
              <label htmlFor={inputId} className="block text-xs font-medium text-foreground">
                Clases para {label}
              </label>
              <input
                id={inputId}
                type="text"
                value={value}
                maxLength={MAX_CUSTOM_CLASS_LENGTH}
                onChange={e => updateSection(key, { ...sections[key], custom_class: e.target.value })}
                placeholder="bg-cuadricula"
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
              {issue ? (
                <IssueMessage message={issue} />
              ) : (
                <p className="text-xs text-muted-foreground">
                  Ejemplos: <code>bg-cuadricula</code> o <code>bg-puntos</code> (definilas arriba).
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
