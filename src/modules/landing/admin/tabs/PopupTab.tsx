import { Trash2 } from 'lucide-react';
import { Button } from '../../../../components/ui/button';
import { Input } from '../../../../components/ui/input';
import { Separator } from '../../../../components/ui/separator';
import { ImagePositionField } from '../components/ImagePositionField';
import { ButtonStyleFields } from '../components/ButtonStyleFields';
import { SectionColorField } from '../components/SectionColorField';
import { DEFAULT_SECTIONS } from '../../config';
import type { LandingSections, LandingTheme } from '../../types';

interface PopupTabProps {
  sections: LandingSections; updateSection: (k: string, v: unknown) => void;
  triggerUpload: (t: string) => void; uploadingImage: string | null;
  theme: LandingTheme; updateTheme: (k: string, v: string) => void;
}

export function PopupTab({ sections, updateSection, triggerUpload, uploadingImage, theme, updateTheme }: PopupTabProps) {
  const p = sections.popup ?? { enabled: false, title: '', subtitle: '', description: '', button_text: '', button_url: '', image_url: null, overlay_color: '#111827', overlay_opacity: 80 };
  return (
    <div className="space-y-5">
      <label className="flex items-center gap-3 rounded-xl border p-4 cursor-pointer hover:bg-muted/40 transition-all duration-200">
        <input
          type="checkbox"
          checked={p.enabled}
          onChange={() => updateSection('popup', { ...p, enabled: !p.enabled })}
          className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
        />
        <span className="text-sm font-medium text-foreground">Activar popup de marketing</span>
      </label>
      <Separator />
      <div>
        <label className="text-sm font-medium text-foreground">Texto del botón</label>
        <Input value={p.button_text} onChange={e => updateSection('popup', { ...p, button_text: e.target.value })} className="mt-1.5 h-12 rounded-xl" placeholder="Ver oferta" />
      </div>
      <div>
        <label className="text-sm font-medium text-foreground">URL del botón</label>
        <Input value={p.button_url} onChange={e => updateSection('popup', { ...p, button_url: e.target.value })} className="mt-1.5 h-12 rounded-xl" placeholder="#contacto o https://..." />
      </div>
      <Separator />
      <div>
        <label className="text-sm font-medium text-foreground mb-2 block">Imagen de fondo</label>
        <div className="flex items-center gap-4">
          <Button variant="outline" size="sm" onClick={() => triggerUpload('popup_image')} disabled={!!uploadingImage}>
            {uploadingImage === 'popup_image' ? 'Subiendo...' : p.image_url ? 'Cambiar' : 'Subir imagen'}
          </Button>
          {p.image_url && (
            <>
              <img src={p.image_url} alt="" className="h-16 w-32 rounded-xl object-cover border" />
              <Button variant="ghost" size="sm" className="text-destructive" onClick={() => updateSection('popup', { ...p, image_url: null })}>
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </>
          )}
        </div>
      </div>
      <SectionColorField
        label="Color de fondo"
        description="Color de fondo de la tarjeta del popup. Se ve detrás de la imagen y del botón."
        value={p.overlay_color}
        fallback={DEFAULT_SECTIONS.popup.overlay_color}
        onChange={v => updateSection('popup', { ...p, overlay_color: v })}
      />
      {p.image_url && (
        <div className="rounded-xl border bg-muted/20 p-3">
          <ImagePositionField
            imageUrl={p.image_url}
            value={p.background_position}
            onChange={v => updateSection('popup', { ...p, background_position: v })}
          />
        </div>
      )}
      <ButtonStyleFields baseKey="popup_button" label="Botón del popup" theme={theme} updateTheme={updateTheme} defaultBg={theme.button_color} />
    </div>
  );
}