import { Trash2 } from 'lucide-react';
import { Button } from '../../../../components/ui/button';
import { Input } from '../../../../components/ui/input';
import { ColorField } from '../../../../components/ui/color-field';
import { Separator } from '../../../../components/ui/separator';
import { SectionTextStyleFields } from '../components/SectionTextStyleFields';
import { ButtonStyleFields } from '../components/ButtonStyleFields';
import { SectionBackgroundFields } from '../components/SectionBackgroundFields';
import { SectionColorField } from '../components/SectionColorField';
import { DEFAULT_THEME } from '../../config';
import type { LandingSections, LandingTheme } from '../../types';

interface CtaTabProps {
  sections: LandingSections; updateSection: (k: string, v: unknown) => void;
  triggerUpload: (t: string) => void; uploadingImage: string | null;
  theme: LandingTheme; updateTheme: (k: string, v: string) => void;
}

export function CtaTab({ sections, updateSection, triggerUpload, uploadingImage, theme, updateTheme }: CtaTabProps) {
  const c = sections.cta;
  return (
    <div className="space-y-5">
      <div>
        <label className="text-sm font-medium text-foreground">Título</label>
        <Input value={c.title} onChange={e => updateSection('cta', { ...c, title: e.target.value })} className="mt-1.5 h-12 rounded-xl" />
      </div>
      <div>
        <label className="text-sm font-medium text-foreground">Descripción</label>
        <Input value={c.description} onChange={e => updateSection('cta', { ...c, description: e.target.value })} className="mt-1.5 h-12 rounded-xl" />
      </div>
      <div>
        <label className="text-sm font-medium text-foreground">Texto del botón</label>
        <Input value={c.button_text} onChange={e => updateSection('cta', { ...c, button_text: e.target.value })} className="mt-1.5 h-12 rounded-xl" />
      </div>
      <div>
        <label className="text-sm font-medium text-foreground">Acción del botón</label>
        <select value={c.button_action} onChange={e => updateSection('cta', { ...c, button_action: e.target.value })}
          className="mt-1.5 w-full h-12 rounded-xl border border-input bg-background px-3 py-2 text-sm transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <option value="booking">Reservar Turno</option>
          <option value="info">Solicitar Información</option>
        </select>
      </div>
      <Separator />

      <SectionColorField
        label="Fondo de la sección"
        description="Color de fondo de la llamada a la acción. Si subís una imagen, se usa esa imagen en su lugar."
        value={theme.cta_bg_color}
        fallback={DEFAULT_THEME.cta_bg_color}
        onChange={v => updateTheme('cta_bg_color', v)}
        gradientBase="cta_bg"
        theme={theme}
        updateTheme={updateTheme}
        hasImage={!!c.image_url}
      />

      <div>
        <label className="text-sm font-medium text-foreground mb-2 block">Imagen de fondo</label>
        <div className="flex items-center gap-4">
          <Button variant="outline" size="sm" onClick={() => triggerUpload('cta_image')} disabled={!!uploadingImage}>
            {uploadingImage === 'cta_image' ? 'Subiendo...' : c.image_url ? 'Cambiar' : 'Subir imagen'}
          </Button>
          {c.image_url && (
            <>
              <img src={c.image_url} alt="" className="h-16 w-32 rounded-xl object-cover border" />
              <Button variant="ghost" size="sm" className="text-destructive" onClick={() => updateSection('cta', { ...c, image_url: null })}>
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </>
          )}
        </div>
      </div>
      {c.image_url && (
        <>
          <div>
            <label className="text-sm font-medium text-foreground">Color de capa</label>
            <div className="flex items-center gap-2.5 mt-1.5">
              <ColorField
                value={c.overlay_color}
                fallback="#000000"
                placeholder="#000000"
                onChange={v => updateSection('cta', { ...c, overlay_color: v })}
                className="flex-1 min-w-0"
                swatchClassName="h-8 w-8"
                inputClassName="h-9 font-mono text-xs"
                ariaLabel="Color de capa"
              />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium text-foreground">Opacidad de capa — {c.overlay_opacity}%</label>
            <input type="range" min="0" max="100" value={c.overlay_opacity}
              onChange={e => updateSection('cta', { ...c, overlay_opacity: Number(e.target.value) })}
              className="w-full mt-1" />
          </div>
        </>
      )}
      <SectionBackgroundFields
        imageUrl={c.image_url}
        fixed={c.background_fixed}
        hideUpload
        onFixedChange={v => updateSection('cta', { ...c, background_fixed: v })}
        backgroundPosition={c.background_position}
        onBackgroundPositionChange={v => updateSection('cta', { ...c, background_position: v })}
      />
      <SectionTextStyleFields sectionKey="cta" theme={theme} updateTheme={updateTheme} />
      <ButtonStyleFields baseKey="cta_button" label="Botón de la llamada a la acción" theme={theme} updateTheme={updateTheme} defaultBg={theme.button_color} />
    </div>
  );
}
