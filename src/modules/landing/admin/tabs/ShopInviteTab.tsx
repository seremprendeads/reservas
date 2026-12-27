import { Trash2 } from 'lucide-react';
import { Button } from '../../../../components/ui/button';
import { Input } from '../../../../components/ui/input';
import { ColorField } from '../../../../components/ui/color-field';
import { Separator } from '../../../../components/ui/separator';
import { SectionTextStyleFields } from '../components/SectionTextStyleFields';
import { ButtonStyleFields } from '../components/ButtonStyleFields';
import { SectionBackgroundFields } from '../components/SectionBackgroundFields';
import { SectionGradientFields } from '../components/SectionGradientFields';
import type { LandingSections, LandingTheme } from '../../types';
import { DEFAULT_SECTIONS } from '../../config';

interface ShopInviteTabProps {
  sections: LandingSections; updateSection: (k: string, v: unknown) => void;
  triggerUpload: (t: string) => void; uploadingImage: string | null;
  theme: LandingTheme; updateTheme: (k: string, v: string) => void;
}

export function ShopInviteTab({ sections, updateSection, triggerUpload, uploadingImage, theme, updateTheme }: ShopInviteTabProps) {
  const si = { ...DEFAULT_SECTIONS.shop_invite, ...(sections.shop_invite || {}) };
  return (
    <div className="space-y-5">
      <div>
        <label className="text-sm font-medium text-foreground">Título</label>
        <Input value={si.title} onChange={e => updateSection('shop_invite', { ...si, title: e.target.value })} className="mt-1.5 h-12 rounded-xl" placeholder="Visitanos en nuestra Tienda" />
      </div>
      <div>
        <label className="text-sm font-medium text-foreground">Subtítulo</label>
        <Input value={si.subtitle} onChange={e => updateSection('shop_invite', { ...si, subtitle: e.target.value })} className="mt-1.5 h-12 rounded-xl" placeholder="Descubrí todos nuestros productos" />
      </div>
      <div>
        <label className="text-sm font-medium text-foreground">Texto</label>
        <textarea value={si.description || ''} onChange={e => updateSection('shop_invite', { ...si, description: e.target.value })} rows={3}
          placeholder="Párrafo opcional debajo del subtítulo..."
          className="mt-1.5 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-all duration-200" />
      </div>
      <div>
        <label className="text-sm font-medium text-foreground">Texto del botón</label>
        <Input value={si.button_text} onChange={e => updateSection('shop_invite', { ...si, button_text: e.target.value.toUpperCase() })} className="mt-1.5 h-12 rounded-xl uppercase" placeholder="IR A LA TIENDA" />
      </div>

      <Separator />

      <div>
        <label className="text-sm font-medium text-foreground mb-2 block">Imagen de fondo</label>
        <div className="flex items-center gap-4">
          <Button variant="outline" size="sm" onClick={() => triggerUpload('shop_invite_image')} disabled={!!uploadingImage}>
            {uploadingImage === 'shop_invite_image' ? 'Subiendo...' : si.image_url ? 'Cambiar' : 'Subir imagen'}
          </Button>
          {si.image_url && (
            <>
              <img src={si.image_url} alt="" className="h-16 w-32 rounded-xl object-cover border" />
              <Button variant="ghost" size="sm" className="text-destructive" onClick={() => updateSection('shop_invite', { ...si, image_url: null })}>
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </>
          )}
        </div>
      </div>
      {si.image_url && (
        <>
          <div>
            <label className="text-sm font-medium text-foreground">Color de capa</label>
            <div className="flex items-center gap-2.5 mt-1.5">
              <ColorField
                value={si.overlay_color}
                fallback="#000000"
                placeholder="#000000"
                onChange={v => updateSection('shop_invite', { ...si, overlay_color: v })}
                className="flex-1 min-w-0"
                swatchClassName="h-8 w-8"
                inputClassName="h-9 font-mono text-xs"
                ariaLabel="Color de capa"
              />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium text-foreground">Opacidad de capa — {si.overlay_opacity}%</label>
            <input type="range" min="0" max="100" value={si.overlay_opacity}
              onChange={e => updateSection('shop_invite', { ...si, overlay_opacity: Number(e.target.value) })}
              className="w-full mt-1" />
          </div>
        </>
      )}

      <SectionGradientFields
        base="shop_invite_bg"
        color={si.overlay_color}
        theme={theme}
        updateTheme={updateTheme}
        hasImage={!!si.image_url}
      />

      <SectionBackgroundFields
        imageUrl={si.image_url}
        fixed={si.background_fixed}
        hideUpload
        onFixedChange={v => updateSection('shop_invite', { ...si, background_fixed: v })}
        backgroundPosition={si.background_position}
        onBackgroundPositionChange={v => updateSection('shop_invite', { ...si, background_position: v })}
      />

      <SectionTextStyleFields
        sectionKey="shop_invite"
        theme={theme}
        updateTheme={updateTheme}
        fallbacks={{ title: '#ffffff', subtitle: 'rgba(255,255,255,0.7)', text: 'rgba(255,255,255,0.5)' }}
      />
      <ButtonStyleFields baseKey="shop_invite_button" label="Botón Ver tienda" theme={theme} updateTheme={updateTheme} defaultBg={theme.button_color} />
    </div>
  );
}
