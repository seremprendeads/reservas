import { Check, Loader2, Sparkles } from 'lucide-react';
import { SPA_DEMO_TEMPLATES, type SpaDemoTemplate } from '../lib/spa-demo-templates';

interface SpaDemoTemplatePickerProps {
  applyingId: string | null;
  disabled?: boolean;
  onApply: (template: SpaDemoTemplate) => void;
}

export function SpaDemoTemplatePicker({
  applyingId,
  disabled = false,
  onApply,
}: SpaDemoTemplatePickerProps) {
  return (
    <section className="space-y-4">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-primary/10 p-2 text-primary shrink-0">
          <Sparkles className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-base font-medium text-foreground">Plantillas demo de Spa y Belleza</h3>
          <p className="text-sm text-foreground/60">
            Hacé clic en una tarjeta para aplicar automáticamente la plantilla completa: landing, branding, Bio, productos demo y planes.
          </p>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {SPA_DEMO_TEMPLATES.map((template) => {
          const isApplying = applyingId === template.id;
          return (
            <button
              key={template.id}
              type="button"
              onClick={() => onApply(template)}
              disabled={disabled}
              className="group relative overflow-hidden rounded-2xl border border-border bg-card text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-[0_12px_30px_rgba(0,0,0,.10)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 disabled:hover:shadow-none"
            >
              <div className="relative aspect-[4/3] overflow-hidden bg-muted">
                <img
                  src={template.thumbnailUrl}
                  alt={`Vista previa de ${template.title}`}
                  className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.02]"
                  loading="lazy"
                />
                <span className="absolute left-3 top-3 rounded-full bg-background/90 px-2.5 py-1 text-[11px] font-medium text-foreground shadow-sm backdrop-blur">
                  Spa
                </span>
                <div
                  className={`absolute inset-0 flex items-center justify-center bg-black/35 transition-opacity ${
                    isApplying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 rounded-full bg-background/95 px-4 py-2 text-xs font-medium text-foreground shadow-sm">
                    {isApplying ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Aplicando…
                      </>
                    ) : (
                      <>
                        <Check className="h-4 w-4" />
                        Aplicar plantilla
                      </>
                    )}
                  </span>
                </div>
              </div>
              <div className="space-y-1 p-4">
                <h4 className="text-sm font-medium text-foreground">{template.title}</h4>
                <p className="text-xs leading-relaxed text-foreground/60">{template.description}</p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
