import { useState, useEffect } from 'react';
import { XCircle, RotateCcw, Circle, Square } from 'lucide-react';
import { cn } from '../../lib/utils';
import { Branding } from '../../lib/supabase';
import { compressImage as compressImageUtil } from '../../lib/image-utils';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { ColorField } from '../../components/ui/color-field';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Separator } from '../../components/ui/separator';
import { useTheme } from '../../contexts/ThemeContext';
import { useBusiness } from '../../contexts/BusinessContext';
import { allThemes } from '../../themes';
import { AVAILABLE_FONTS } from '../../modules/landing/config';
import { authInvoke } from './helpers';
import { useImageUpload } from '../../hooks/useImageUpload';
import { PhonePreview } from '../../components/admin/PhonePreview';

const BRANDING_FONT_OPTIONS = [
  { id: 'Newsreader', label: 'Newsreader (Serif)' },
  ...AVAILABLE_FONTS.map(f => ({ id: f.id, label: f.label })),
];

export function AppearanceManager({
  branding, onRefresh, showSuccess
}: {
  branding: Branding | null;
  onRefresh: () => void;
  showSuccess: (msg: string) => void;
}) {
  const { business } = useBusiness();
  const [logoUrl, setLogoUrl] = useState(branding?.logo_url || '');
  const [logoShape, setLogoShape] = useState<'circle' | 'square'>(branding?.logo_shape || 'circle');
  const [title, setTitle] = useState(branding?.title || 'Reserva tu Turno');
  const [subtitle, setSubtitle] = useState(branding?.subtitle || 'Implementación digital para servicios');
  const [primaryColor, setPrimaryColor] = useState(branding?.primary_color || '#059669');
  const [bgColor, setBgColor] = useState(branding?.background_color || '#111827');
  const [cardBgColor, setCardBgColor] = useState(branding?.card_bg_color || '#1f2937');
  const [textColor, setTextColor] = useState(branding?.text_color || '#ffffff');
  const [mutedColor, setMutedColor] = useState(branding?.muted_color || '#e6e6e6');
  const [captionColor, setCaptionColor] = useState(branding?.caption_color || '#e6e6e6');
  const [fontHeading, setFontHeading] = useState(branding?.font_heading || 'Newsreader');
  const [fontBody, setFontBody] = useState(branding?.font_body || 'Inter');
  const [bgImageUrl, setBgImageUrl] = useState(branding?.background_image_url || '');
  const [bgOpacity, setBgOpacity] = useState(branding?.bg_opacity ?? 80);
  const [overlayColor, setOverlayColor] = useState(branding?.overlay_color || branding?.background_color || '#111827');
  // El encabezado tiene su propio color, separado del de las tarjetas y el pie.
  // Antes se guardaba primaryColor, asi que el campo del panel no hacia nada.
  const [headerColor, setHeaderColor] = useState(branding?.header_color || branding?.card_bg_color || '#1f2937');
  const [headerOpacity, setHeaderOpacity] = useState(branding?.header_opacity ?? 26);
  const [headerTitleColor, setHeaderTitleColor] = useState(branding?.header_title_color || branding?.text_color || '#ffffff');
  const [headerDescriptionColor, setHeaderDescriptionColor] = useState(branding?.header_description_color || branding?.muted_color || '#e6e6e6');
  const [mainTitleColor, setMainTitleColor] = useState(branding?.main_title_color || branding?.text_color || '#ffffff');
  const [mainDescriptionColor, setMainDescriptionColor] = useState(branding?.main_description_color || branding?.caption_color || '#e6e6e6');
  const [saving, setSaving] = useState(false);
  const [selectedThemeId, setSelectedThemeId] = useState<string>('');
  const logo = useImageUpload({
    bucket: 'branding',
    filePrefix: 'logo',
    compress: (f) => compressImage(f, 'logo'),
  });
  const bg = useImageUpload({
    bucket: 'branding',
    filePrefix: 'bg',
    compress: (f) => compressImage(f, 'bg'),
  });
  const uploading = logo.uploading || bg.uploading;
  const { setTheme } = useTheme();

  useEffect(() => {
    if (!branding) return;
    setHeaderColor(branding.header_color || branding.card_bg_color || '#1f2937');
    setHeaderOpacity(branding.header_opacity ?? 26);
    setHeaderTitleColor(branding.header_title_color || branding.text_color || '#ffffff');
    setHeaderDescriptionColor(branding.header_description_color || branding.muted_color || '#e6e6e6');
    setMainTitleColor(branding.main_title_color || branding.text_color || '#ffffff');
    setMainDescriptionColor(branding.main_description_color || branding.caption_color || '#e6e6e6');
    setFontHeading(branding.font_heading || 'Newsreader');
    setFontBody(branding.font_body || 'Inter');
  }, [branding]);

  const applyTheme = (themeId: string) => {
    const t = allThemes.find(t => t.id === themeId);
    if (!t) return;
    setSelectedThemeId(themeId);
    setTheme(t);
    setPrimaryColor(t.tokens.primary);
    setBgColor(t.tokens.background);
    setCardBgColor(t.tokens.cardBg);
    setTextColor(t.tokens.text);
    setMutedColor(t.tokens.textMuted);
    setCaptionColor(t.tokens.caption);
  };

  const compressImage = (file: File, type: 'logo' | 'bg'): Promise<Blob> => {
    const opts = type === 'logo'
      ? { maxWidth: 400, maxHeight: 400, quality: 0.8 }
      : { maxWidth: 1920, maxHeight: 1080, quality: 0.85 };
    const maxSize = type === 'logo' ? 500 * 1024 : 2 * 1024 * 1024;

    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        if (file.size <= maxSize && img.width <= opts.maxWidth && img.height <= opts.maxHeight && file.type !== 'image/gif') {
          resolve(file);
          return;
        }
        compressImageUtil(file, opts).then(resolve, reject);
      };
      img.onerror = () => reject(new Error('Error al leer imagen'));
      img.src = url;
    });
  };

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    logo.handleFileChange(e, (url) => setLogoUrl(url), (msg) => showSuccess(msg));
  };

  const handleBgChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    bg.handleFileChange(e, (url) => setBgImageUrl(url), (msg) => showSuccess(msg));
  };

  const saveBranding = async () => {
    setSaving(true);
    try {
      const data = {
                logo_url: logoUrl,
        logo_shape: logoShape,
        title,
        subtitle,
        primary_color: primaryColor,
        background_color: bgColor,
        card_bg_color: cardBgColor,
        text_color: textColor,
        muted_color: mutedColor,
        caption_color: captionColor,
        font_heading: fontHeading,
        font_body: fontBody,
        background_image_url: bgImageUrl,
        bg_opacity: bgOpacity,
        overlay_color: overlayColor,
        header_color: headerColor,
        header_opacity: headerOpacity,
        header_title_color: headerTitleColor,
        header_description_color: headerDescriptionColor,
        main_title_color: mainTitleColor,
        main_description_color: mainDescriptionColor,
      };

      const { data: res, error } = await authInvoke('admin-update-branding', data);

      if (error || !res?.success) {
        showSuccess(res?.error || 'Error al guardar');
        return;
      }

      onRefresh();
      showSuccess('Apariencia guardada correctamente');
    } catch {
      showSuccess('Error al conectar con el servidor');
    } finally {
      setSaving(false);
    }
  };

  const renderColorPicker = (label: string, value: string, set: (value: string) => void) => (
    <div key={label} className="space-y-2">
      <label className="text-xs font-medium text-foreground">{label}</label>
      <div className="flex items-center gap-2.5">
        <ColorField
          value={value}
          fallback="#000000"
          placeholder="#000000"
          onChange={(v) => { set(v); setSelectedThemeId(''); }}
          className="flex-1 min-w-0"
          swatchClassName="h-8 w-8 rounded-xl"
          inputClassName="h-12 rounded-xl font-mono text-xs"
          ariaLabel={label}
        />
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        {/* ── Left: Controls ──────────────────────────────────────────── */}
        <div className="lg:col-span-3 space-y-8">
          {/* Temas */}
          <Card className="shadow-[0_8px_30px_rgba(0,0,0,.05)] border-border/60">
            <CardContent className="pt-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {allThemes.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => applyTheme(t.id)}
                    className={`relative flex items-center gap-2 rounded-xl border-2 p-3 transition-all duration-200 hover:shadow-premium ${
                      selectedThemeId === t.id ? 'border-primary ring-2 ring-primary/20' : 'border-border'
                    }`}
                    style={{ backgroundColor: '#10b77f' }}
                  >
                    <div className="flex gap-1.5">
                      <div className="h-5 w-5 rounded-full border border-white/10" style={{ backgroundColor: t.tokens.primary }} />
                      <div className="h-5 w-5 rounded-full border border-white/10" style={{ backgroundColor: t.tokens.background }} />
                      <div className="h-5 w-5 rounded-full border border-white/10" style={{ backgroundColor: t.tokens.cardBg }} />
                      <div className="h-5 w-5 rounded-full border border-white/10" style={{ backgroundColor: t.tokens.text }} />
                      <div className="h-5 w-5 rounded-full border border-white/10" style={{ backgroundColor: t.tokens.textMuted }} />
                    </div>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Logo + Textos */}
          <Card className="shadow-[0_8px_30px_rgba(0,0,0,.05)] border-border/60">
            <CardHeader>
              <CardTitle className="font-display">Logo y textos</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-3">
                <label className="text-sm font-medium text-foreground">Logo</label>
                <div className="flex items-center gap-4 flex-wrap">
                  <div
                    className={cn(
                      'flex items-center justify-center overflow-hidden border shrink-0',
                      logoShape === 'square' ? 'h-14 w-auto max-w-[160px] px-2 rounded-lg' : 'h-14 w-14 rounded-full'
                    )}
                    style={{ backgroundColor: primaryColor }}
                  >
                    {logoUrl ? (
                      <img
                        src={logoUrl}
                        alt="Logo"
                        className={logoShape === 'square' ? 'h-full w-auto object-contain' : 'h-full w-full object-cover'}
                      />
                    ) : (
                      <svg className="h-7 w-7 text-white shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                    )}
                  </div>
                  <div className="flex gap-3">
                    <Button onClick={() => logo.fileInputRef.current?.click()} disabled={uploading} variant="outline" size="sm">
                      {uploading ? 'Subiendo...' : logoUrl ? 'Cambiar' : 'Subir logo'}
                    </Button>
                    {logoUrl && (
                      <Button onClick={() => setLogoUrl('')} variant="ghost" size="sm" className="text-destructive">
                        Eliminar
                      </Button>
                    )}
                  </div>
                  <div className="flex items-center gap-1 rounded-xl border p-1">
                    <button
                      type="button"
                      title="Círculo"
                      onClick={() => setLogoShape('circle')}
                      className={cn(
                        'flex h-9 w-9 items-center justify-center rounded-lg transition-all duration-200',
                        logoShape === 'circle' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted/40'
                      )}
                    >
                      <Circle className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      title="Cuadrado"
                      onClick={() => setLogoShape('square')}
                      className={cn(
                        'flex h-9 w-9 items-center justify-center rounded-lg transition-all duration-200',
                        logoShape === 'square' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted/40'
                      )}
                    >
                      <Square className="h-4 w-4" />
                    </button>
                  </div>
                  <input ref={logo.fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleLogoChange} />
                </div>
                <p className="text-xs text-muted-foreground">
                  {logoShape === 'circle'
                    ? 'Círculo: recorta la imagen al centro. Subí una imagen cuadrada (ej. 400×400px) para que no se corte mal.'
                    : 'Cuadrado: muestra el logo completo sin recortar. Sirve tanto para un ícono cuadrado como para un logo ancho (ícono + texto). Recomendado: fondo transparente (PNG).'}
                </p>
              </div>
              <Separator />
              <div className="grid gap-5 md:grid-cols-2">
                <div className="space-y-3">
                  <label className="text-sm font-medium text-foreground">Título principal</label>
                  <Input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="h-12 rounded-xl" placeholder="Reserva tu Turno" />
                </div>
                <div className="space-y-3">
                  <label className="text-sm font-medium text-foreground">Subtítulo</label>
                  <Input type="text" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} className="h-12 rounded-xl" placeholder="Implementación digital para servicios" />
                </div>
              </div>
              <Separator />
              <div className="grid gap-5 md:grid-cols-2">
                <div className="space-y-3">
                  <label className="text-sm font-medium text-foreground">Tipografía de títulos</label>
                  <select
                    value={fontHeading}
                    onChange={(e) => setFontHeading(e.target.value)}
                    className="h-12 w-full rounded-xl border border-input bg-background px-3 text-sm"
                  >
                    {BRANDING_FONT_OPTIONS.map(f => (
                      <option key={f.id} value={f.id}>{f.label}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-3">
                  <label className="text-sm font-medium text-foreground">Tipografía de textos</label>
                  <select
                    value={fontBody}
                    onChange={(e) => setFontBody(e.target.value)}
                    className="h-12 w-full rounded-xl border border-input bg-background px-3 text-sm"
                  >
                    {BRANDING_FONT_OPTIONS.map(f => (
                      <option key={f.id} value={f.id}>{f.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Se aplica en Reservas y Tienda. En Bio se copia al aplicar una plantilla y después se puede ajustar por sección.
              </p>
            </CardContent>
          </Card>

          {/* Colores */}
          <Card className="shadow-[0_8px_30px_rgba(0,0,0,.05)] border-border/60">
            <CardHeader>
              <CardTitle className="font-display">Colores</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              {[
                { label: 'Principal (botones, acentos)', value: primaryColor, set: setPrimaryColor },
                { label: 'Fondo de página', value: bgColor, set: setBgColor },
                { label: 'Encabezado (fondo)', value: headerColor, set: setHeaderColor },
                { label: 'Tarjetas y pie', value: cardBgColor, set: setCardBgColor },
                { label: 'Títulos generales', value: textColor, set: setTextColor },
                { label: 'Subtítulos generales', value: mutedColor, set: setMutedColor },
                { label: 'Pasos e informativos', value: captionColor, set: setCaptionColor },
              ].map(c => renderColorPicker(c.label, c.value, c.set))}

              <Separator />

              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Encabezado (header)</p>
                {renderColorPicker('Título', headerTitleColor, setHeaderTitleColor)}
                {renderColorPicker('Texto / descripción', headerDescriptionColor, setHeaderDescriptionColor)}
              </div>

              <Separator />

              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Contenido principal (main)</p>
                {renderColorPicker('Título', mainTitleColor, setMainTitleColor)}
                {renderColorPicker('Texto / descripción', mainDescriptionColor, setMainDescriptionColor)}
              </div>
            </CardContent>
          </Card>

          {/* Fondo */}
          <Card className="shadow-[0_8px_30px_rgba(0,0,0,.05)] border-border/60">
            <CardHeader>
              <CardTitle className="font-display">Imagen de fondo</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              {bgImageUrl && (
                <div className="relative h-24 w-full overflow-hidden rounded-xl">
                  <img src={bgImageUrl} alt="Fondo" className="h-full w-full object-cover" />
                  <button onClick={() => setBgImageUrl('')}
                    className="absolute right-2 top-2 rounded-lg bg-black/50 p-1.5 text-white backdrop-blur-sm hover:bg-black/70 transition-colors">
                    <XCircle className="h-4 w-4" />
                  </button>
                </div>
              )}
                <div className="flex gap-3">
                <Button onClick={() => bg.fileInputRef.current?.click()} disabled={uploading} variant="outline" size="sm">
                  {uploading ? 'Subiendo...' : bgImageUrl ? 'Cambiar fondo' : 'Subir fondo'}
                </Button>
                <span className="text-xs text-muted-foreground self-center">1920×1080 · Máx 5MB</span>
              </div>
              <input ref={bg.fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleBgChange} />
              {bgImageUrl && (
                <>
                  <Separator />
                  <div className="space-y-3">
                    <label className="text-xs font-medium text-foreground">color de capa</label>
                    <div className="flex items-center gap-3">
                      <ColorField
                        value={overlayColor}
                        fallback="#000000"
                        placeholder="#000000"
                        onChange={setOverlayColor}
                        className="flex-1 min-w-0"
                        swatchClassName="h-8 w-8 rounded-xl"
                        inputClassName="h-12 rounded-xl font-mono text-xs"
                        ariaLabel="color de capa"
                      />
                    </div>
                  </div>
                  <div className="space-y-3">
                    <label className="text-xs font-medium text-foreground">Opacidad — {bgOpacity}%</label>
                    <input type="range" min="0" max="100" value={bgOpacity}
                      onChange={(e) => setBgOpacity(Number(e.target.value))}
                      className="w-full h-2 rounded-full appearance-none cursor-pointer"
                      style={{ accentColor: primaryColor }} />
                    <div className="flex justify-between text-[10px] text-muted-foreground">
                      <span>Transparente</span><span>Opaco</span>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Transparencia de la barra superior */}
          <Card>
            <CardContent className="p-5 space-y-3">
              <label className="text-xs font-medium text-foreground">
                Transparencia del encabezado — {headerOpacity}%
              </label>
              <input type="range" min="0" max="100" value={headerOpacity}
                onChange={(e) => setHeaderOpacity(Number(e.target.value))}
                className="w-full cursor-pointer"
                style={{ accentColor: primaryColor }} />
              <div className="flex justify-between text-[10px] text-muted-foreground">
                <span>Transparente</span><span>Opaco</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Se aplica al color de «Encabezado». En 0% la barra desaparece y se ve el fondo detrás.
              </p>
            </CardContent>
          </Card>

          {/* Guardar */}
          <div className="flex gap-2">
            <Button onClick={saveBranding} disabled={saving} size="lg" className="flex-1 h-14 text-base font-semibold">
              {saving ? 'Guardando...' : 'Guardar apariencia'}
            </Button>
            <Button variant="outline" size="lg" className="h-14 px-5" onClick={() => {
              setPrimaryColor('#059669'); setBgColor('#111827'); setCardBgColor('#1f2937');
              setTextColor('#ffffff'); setMutedColor('#e6e6e6'); setCaptionColor('#e6e6e6');
              setOverlayColor('#111827'); setBgOpacity(80);
              setHeaderColor('#1f2937'); setHeaderOpacity(26);
              setHeaderTitleColor('#ffffff'); setHeaderDescriptionColor('#e6e6e6');
              setMainTitleColor('#ffffff'); setMainDescriptionColor('#e6e6e6');
              setFontHeading('Newsreader'); setFontBody('Inter');
              setSelectedThemeId('');
            }} title="Restaurar valores predeterminados">
              <RotateCcw className="w-5 h-5" />
            </Button>
          </div>
        </div>

        {/* ── Right: Phone Preview ─────────────────────────────────────── */}
        <PhonePreview
          bgColor={bgColor}
          primaryColor={primaryColor}
          headerColor={headerColor}
          headerOpacity={headerOpacity}
          headerTitleColor={headerTitleColor}
          headerDescriptionColor={headerDescriptionColor}
          mainTitleColor={mainTitleColor}
          mainDescriptionColor={mainDescriptionColor}
          logoUrl={logoUrl}
          logoShape={logoShape}
          title={title}
          subtitle={subtitle}
          mutedColor={mutedColor}
          textColor={textColor}
          cardBgColor={cardBgColor}
          bgImageUrl={bgImageUrl}
          overlayColor={overlayColor}
          bgOpacity={bgOpacity}
          businessSlug={business?.slug || ''}
        />
      </div>
    </div>
  );
}