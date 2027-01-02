import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Eye, Save, Loader2, Globe, Download, FileJson, FileText, Upload, RotateCcw } from 'lucide-react';
import { Button } from '../../../components/ui/button';
import { Card, CardContent } from '../../../components/ui/card';
import type { Business } from '../../../lib/supabase';
import type { LandingSections } from '../types';
import { ADMIN_TABS, type AdminTab } from './lib/constants';
import { useLandingCrud } from './hooks/useLandingCrud';
import { useLandingUpload } from './hooks/useLandingUpload';
import { PreviewPanel } from './components/PreviewPanel';
import { GeneralTab } from './tabs/GeneralTab';
import { MenuTab } from './tabs/MenuTab';
import { HeroTab } from './tabs/HeroTab';
import { AboutTab } from './tabs/AboutTab';
import { AboutTextTab } from './tabs/AboutTextTab';
import { MainServiceTab } from './tabs/MainServiceTab';
import { ServicesTab } from './tabs/ServicesTab';
import { WhyChooseUsTab } from './tabs/WhyChooseUsTab';
import { GalleryTab } from './tabs/GalleryTab';
import { BannerTab } from './tabs/BannerTab';
import { TestimonialsTab } from './tabs/TestimonialsTab';
import { FaqTab } from './tabs/FaqTab';
import { CtaTab } from './tabs/CtaTab';
import { PlansTab } from './tabs/PlansTab';
import { MapTab } from './tabs/MapTab';
import { FooterTab } from './tabs/FooterTab';
import { DesignTab } from './tabs/DesignTab';
import { DividersTab } from './tabs/DividersTab';
import { MaintenanceTab } from './tabs/MaintenanceTab';
import { ShopInviteTab } from './tabs/ShopInviteTab';
import { SeoMarketingTab } from './tabs/SeoMarketingTab';
import { AdvancedTab } from './tabs/AdvancedTab';
import { parseLandingTemplateJson } from '../lib/template-security';
import { parseDemoTemplateJson, validateTemplateBackgrounds, type DemoBlock } from '../lib/demo-template-security';
import { ClientFormPage } from './components/ClientFormPage';
import { useDemoTemplate } from './hooks/useDemoTemplate';

interface Props {
  business: Business | null;
  activeTab?: AdminTab | null;
  setActiveTab?: (tab: AdminTab | null) => void;
}

const HERO_BASELINE_PREFIX = 'landing-hero-original:';

function readHeroBaseline(businessId: string): LandingSections['hero'] | null {
  try {
    const raw = localStorage.getItem(`${HERO_BASELINE_PREFIX}${businessId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    if (typeof (parsed as { hero_template?: unknown }).hero_template !== 'string') return null;
    return parsed as LandingSections['hero'];
  } catch {
    return null;
  }
}

function saveHeroBaseline(businessId: string, hero: LandingSections['hero']) {
  try {
    localStorage.setItem(`${HERO_BASELINE_PREFIX}${businessId}`, JSON.stringify(hero));
  } catch {
    // Sin acceso a localStorage: el botón seguirá funcionando en esta sesión.
  }
}

export function LandingAdmin({ business, activeTab: externalActiveTab, setActiveTab: externalSetActiveTab }: Props) {
  const {
    landing, sections, theme, template, visibleSections, logoUrl, slug,
    loading, saving, saveMessage,
    setSections, setTheme, setTemplate, setVisibleSections, setLogoUrl, setSaveMessage,
    updateSection, updateTheme, toggleVisibleSection, handleSave, syncThemeToModules,
    reloadLanding, clearBrandingCache,
  } = useLandingCrud({ business });

  const { uploadingImage, uploadError, clearUploadError, fileInputRef, handleImageUpload, triggerUpload } = useLandingUpload({ business, setLogoUrl, setSections });

  const {
    state: demoState,
    loading: demoLoading,
    applying: demoApplying,
    resetting: demoResetting,
    refresh: refreshDemoState,
    applyWithConfirmation: applyDemoWithConfirmation,
    applyBackgroundsWithConfirmation: applyTemplateBackgroundsWithConfirmation,
    resetAccount,
  } = useDemoTemplate();

  const [localActiveTab, setLocalActiveTab] = useState<AdminTab | null>(null);
  const [appliedDemo, setAppliedDemo] = useState<DemoBlock | null>(null);
  const [originalHero, setOriginalHero] = useState<LandingSections['hero'] | null>(null);
  const [presetFileName, setPresetFileName] = useState('');
  const presetFileInputRef = useRef<HTMLInputElement | null>(null);
  const activeTab = externalActiveTab !== undefined ? externalActiveTab : localActiveTab;
  const setActiveTab = externalSetActiveTab ?? setLocalActiveTab;

  useEffect(() => {
    if (activeTab !== 'cta') return;
    const container = document.querySelector<HTMLElement>('[data-preview-container]');
    const target = container?.querySelector<HTMLElement>('#contacto');
    if (!container || !target) return;
    const offset = target.getBoundingClientRect().top - container.getBoundingClientRect().top;
    container.scrollTo({ top: container.scrollTop + offset - 16, behavior: 'smooth' });
  }, [activeTab]);

  useEffect(() => {
    if (business?.id) refreshDemoState();
  }, [business?.id, refreshDemoState]);

  useEffect(() => {
    setOriginalHero(business?.id ? readHeroBaseline(business.id) : null);
  }, [business?.id]);

  useEffect(() => {
    if (!business?.id || !landing || landing.business_id !== business.id || originalHero) return;
    const hero = landing.sections?.hero;
    if (hero) setOriginalHero(hero);
  }, [business?.id, landing, originalHero]);

  const handlePresetFileUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      alert('El archivo de plantilla es demasiado grande.');
      return;
    }
    try {
      const text = await file.text();
      if (!text.trim()) {
        alert('El archivo de plantilla está vacío.');
        return;
      }
      const ta = document.getElementById('preset-json-textarea') as HTMLTextAreaElement | null;
      if (ta) {
        ta.value = text;
        ta.focus();
      }
      setPresetFileName(file.name);
    } catch {
      alert('No se pudo leer el archivo de plantilla.');
    }
  };

  const handleSaveAndClose = async () => {
    await handleSave();
    setActiveTab(null);
  };

  const handleApplyTemplate = async () => {
    const ta = document.getElementById('preset-json-textarea') as HTMLTextAreaElement | null;
    const text = ta?.value || '';
    const result = parseLandingTemplateJson(text);
    if (!result.ok) { alert(result.error); return; }

    const demoResult = parseDemoTemplateJson(text);
    if (!demoResult.ok) { alert(demoResult.error); return; }

    let rawTemplate: unknown;
    try {
      rawTemplate = JSON.parse(text);
    } catch {
      alert('JSON inválido.');
      return;
    }

    const backgroundsResult = validateTemplateBackgrounds(rawTemplate);
    if (!backgroundsResult.ok) { alert(backgroundsResult.error); return; }
    const backgrounds = backgroundsResult.value;
    const hasBackgrounds = Boolean(
      backgrounds.branding_background_url || backgrounds.bio_background_url,
    );

    const warningText = result.warnings.length
      ? `\n\nAvisos de seguridad:\n${result.warnings.slice(0, 6).join('\n')}${result.warnings.length > 6 ? '\n…' : ''}`
      : '';

    if (demoResult.demo) {
      if (!business?.id) { alert('No hay un negocio activo.'); return; }

      const applied = await applyDemoWithConfirmation(rawTemplate);
      if (applied.cancelled) return;
      if (!applied.ok) {
        alert(applied.message || 'No se pudo aplicar la plantilla demo.');
        return;
      }

      setAppliedDemo(demoResult.demo);
      const templateHero = result.value.sections?.hero;
      if (templateHero) {
        setOriginalHero(templateHero);
        saveHeroBaseline(business.id, templateHero);
      }
      clearBrandingCache();
      await reloadLanding();
      if (ta) ta.value = '';
      setPresetFileName('');
      alert(
        `Plantilla demo aplicada: la landing quedó publicada y se actualizaron branding, Bio, productos demo y planes.${warningText}`,
      );
      return;
    }

    let backgroundsApplied = false;
    if (hasBackgrounds) {
      if (!business?.id) { alert('No hay un negocio activo.'); return; }
      const appliedBackgrounds = await applyTemplateBackgroundsWithConfirmation(backgrounds);
      if (appliedBackgrounds.cancelled) return;
      if (!appliedBackgrounds.ok) {
        alert(appliedBackgrounds.message || 'No se pudieron aplicar los fondos.');
        return;
      }
      backgroundsApplied = true;
      clearBrandingCache();
    }

    setAppliedDemo(null);
    if (result.value.template) setTemplate(result.value.template);
    if (result.value.sections) setSections(result.value.sections);
    const templateHero = result.value.sections?.hero;
    if (business?.id && templateHero) {
      setOriginalHero(templateHero);
      saveHeroBaseline(business.id, templateHero);
    }
    if (result.value.theme) setTheme(result.value.theme);
    if (result.value.visible_sections) setVisibleSections(result.value.visible_sections);
    const templateLogo = result.value.sections?.header?.logo_image_url || '';
    if (templateLogo) setLogoUrl(templateLogo);

    let syncText = '';
    if (result.value.theme || result.value.sections) {
      const synced = await syncThemeToModules(
        result.value.theme || theme,
        result.value.sections,
        templateLogo || logoUrl,
      );
      syncText = synced.ok
        ? '\n\nColores, tipografías y branding sincronizados con Reservas, Bio y Tienda.'
        : `\n\nNo se pudo sincronizar el branding: ${synced.message || 'error'}`;
    }

    const backgroundText = backgroundsApplied ? '\n\nFondos de Reservas y Bio actualizados.' : '';

    alert(`Plantilla aplicada correctamente. Guardá desde el constructor.${syncText}${backgroundText}${warningText}`);
    if (ta) ta.value = '';
    setPresetFileName('');
  };

  const handleDownloadJson = () => {
    const preset = {
      template,
      sections,
      theme,
      visible_sections: visibleSections,
      ...(appliedDemo ? { demo: appliedDemo } : {}),
    };
    const blob = new Blob([JSON.stringify(preset, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `plantilla-${(slug || 'landing').replace(/[^a-z0-9-_]+/gi, '-')}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleResetAccount = async () => {
    if (!business?.id) { alert('No hay un negocio activo.'); return; }
    const confirmed = window.confirm(
      'Esto borrará de forma permanente: la landing y el JSON pegado en el constructor, formularios, Bio, servicios y planes, productos, categorías, pedidos, inventario, promociones, reservas, lista de espera, disponibilidad, fechas bloqueadas y legales.\n\nBranding y configuración vuelven a sus valores iniciales.\n\nSe conservan: acceso, usuarios, plan, logo del perfil, medios de pago y dominios personalizados.\n\n¿Resetear la cuenta a cero?',
    );
    if (!confirmed) return;

    const result = await resetAccount();
    if (!result.ok) {
      alert(result.message || 'No se pudo resetear la cuenta.');
      return;
    }

    try {
      localStorage.removeItem(`${HERO_BASELINE_PREFIX}${business.id}`);
    } catch {
      // Sin acceso a localStorage: no es bloqueante.
    }
    setOriginalHero(null);
    setAppliedDemo(null);
    setPresetFileName('');
    const ta = document.getElementById('preset-json-textarea') as HTMLTextAreaElement | null;
    if (ta) ta.value = '';
    clearBrandingCache();
    await reloadLanding();
    alert('Cuenta reseteada a cero. El JSON y todo el contenido fueron eliminados.');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleImageUpload}
      />

      {uploadError && (
        <div className="rounded-xl border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive flex items-center gap-2">
          <span className="shrink-0">Error:</span>
          <span>{uploadError}</span>
          <button onClick={clearUploadError} className="ml-auto shrink-0 hover:opacity-70">✕</button>
        </div>
      )}

      {saveMessage && (
        <div className={`rounded-xl border p-3 text-sm flex items-center gap-2 ${
          saveMessage.type === 'success'
            ? 'border-emerald-500/50 bg-emerald-50 text-emerald-700'
            : 'border-destructive/50 bg-destructive/10 text-destructive'
        }`}>
          <span>{saveMessage.text}</span>
          <button onClick={() => setSaveMessage(null)} className="ml-auto shrink-0 hover:opacity-70">✕</button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
        <div>
          <h2 className="text-2xl font-bold font-display flex items-center gap-2">
            <Globe className="h-6 w-6 text-primary" />
            Landing Page
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            {activeTab ? ADMIN_TABS.find(t => t.id === activeTab)?.label : 'Seleccioná una sección desde el menú'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {slug && (
            <Button variant="outline" size="sm" asChild>
              {/* El negocio "bioweblink" es la web madre del producto: vive en
                  la raiz del dominio (bioweblink.com), no en /bioweblink. */}
              <a href={slug === 'bioweblink' ? '/?preview=1' : `/landing/${encodeURIComponent(slug)}?preview=1`} target="_blank" className="flex items-center gap-1">
                <Eye className="h-4 w-4" /> Ver sitio web
              </a>
            </Button>
          )}
        </div>
      </div>

      {activeTab === 'formulario_ia' ? (
        <ClientFormPage
          businessId={business?.id}
          businessName={business?.name}
          slug={slug}
        />
      ) : (
      <div className={activeTab === 'preset_json' ? 'w-full' : 'flex gap-8'}>

        {/* Panel de edición — solo visible cuando hay tab activo */}
        {activeTab && (
          <div className={activeTab === 'preset_json' ? 'w-full' : 'w-full lg:w-[420px] shrink-0'}>
            <Card className="shadow-[0_8px_30px_rgba(0,0,0,.05)]">
              <CardContent key={activeTab} className="space-y-5 pt-5">
                {activeTab === 'general' && (
                  <GeneralTab
                    slug={slug}
                    visibleSections={visibleSections} toggleVisibleSection={toggleVisibleSection}
                    theme={theme} updateTheme={updateTheme}
                  />
                )}
                {activeTab === 'menu' && (
                  <MenuTab
                    sections={sections} updateSection={updateSection}
                    theme={theme} updateTheme={updateTheme}
                    template={template}
                    logoUrl={logoUrl} setLogoUrl={setLogoUrl} triggerUpload={triggerUpload} uploadingImage={uploadingImage}
                  />
                )}
                {activeTab === 'hero' && (
                  <HeroTab
                    sections={sections}
                    updateSection={updateSection}
                    triggerUpload={triggerUpload}
                    uploadingImage={uploadingImage}
                    theme={theme}
                    updateTheme={updateTheme}
                    originalHero={originalHero}
                    onRestoreOriginal={originalHero ? () => updateSection('hero', originalHero) : undefined}
                  />
                )}
                {activeTab === 'about' && (
                  <AboutTab sections={sections} updateSection={updateSection} triggerUpload={triggerUpload} uploadingImage={uploadingImage} theme={theme} updateTheme={updateTheme} />
                )}
                {activeTab === 'about_text' && (
                  <AboutTextTab sections={sections} updateSection={updateSection} triggerUpload={triggerUpload} uploadingImage={uploadingImage} theme={theme} updateTheme={updateTheme} />
                )}
                {activeTab === 'main_service' && (
                  <MainServiceTab sections={sections} updateSection={updateSection} triggerUpload={triggerUpload} uploadingImage={uploadingImage} theme={theme} updateTheme={updateTheme} />
                )}
                {activeTab === 'services' && (
                  <ServicesTab sections={sections} updateSection={updateSection} triggerUpload={triggerUpload} uploadingImage={uploadingImage} theme={theme} updateTheme={updateTheme} />
                )}
                {activeTab === 'why' && (
                  <WhyChooseUsTab sections={sections} updateSection={updateSection} triggerUpload={triggerUpload} uploadingImage={uploadingImage} theme={theme} updateTheme={updateTheme} />
                )}
                {activeTab === 'gallery' && (
                  <GalleryTab sections={sections} updateSection={updateSection} triggerUpload={triggerUpload} uploadingImage={uploadingImage} theme={theme} updateTheme={updateTheme} />
                )}
                {activeTab === 'banner' && (
                  <BannerTab sections={sections} updateSection={updateSection} triggerUpload={triggerUpload} uploadingImage={uploadingImage} theme={theme} updateTheme={updateTheme} />
                )}
                {activeTab === 'shop_invite' && (
                  <ShopInviteTab sections={sections} updateSection={updateSection} triggerUpload={triggerUpload} uploadingImage={uploadingImage} theme={theme} updateTheme={updateTheme} />
                )}
                {activeTab === 'testimonials' && (
                  <TestimonialsTab sections={sections} updateSection={updateSection} triggerUpload={triggerUpload} uploadingImage={uploadingImage} theme={theme} updateTheme={updateTheme} />
                )}
                {activeTab === 'faq' && (
                  <FaqTab sections={sections} updateSection={updateSection} triggerUpload={triggerUpload} uploadingImage={uploadingImage} theme={theme} updateTheme={updateTheme} />
                )}
                {activeTab === 'cta' && (
                  <CtaTab sections={sections} updateSection={updateSection} triggerUpload={triggerUpload} uploadingImage={uploadingImage} theme={theme} updateTheme={updateTheme} />
                )}
                {activeTab === 'plans' && (
                  <PlansTab sections={sections} updateSection={updateSection} triggerUpload={triggerUpload} uploadingImage={uploadingImage} theme={theme} updateTheme={updateTheme} />
                )}
                {activeTab === 'map' && (
                  <MapTab sections={sections} updateSection={updateSection} triggerUpload={triggerUpload} uploadingImage={uploadingImage} theme={theme} updateTheme={updateTheme} />
                )}
                {activeTab === 'maintenance' && (
                  <MaintenanceTab sections={sections} updateSection={updateSection} triggerUpload={triggerUpload} uploadingImage={uploadingImage} />
                )}
                {activeTab === 'seo_marketing' && (
                  <SeoMarketingTab sections={sections} updateSection={updateSection} triggerUpload={triggerUpload} uploadingImage={uploadingImage} />
                )}
                {activeTab === 'footer' && (
                  <FooterTab sections={sections} updateSection={updateSection} triggerUpload={triggerUpload} uploadingImage={uploadingImage} theme={theme} updateTheme={updateTheme} logoUrl={logoUrl} />
                )}
                {activeTab === 'design' && (
                  <DesignTab theme={theme} updateTheme={updateTheme} businessId={business?.id || ''} />
                )}
                {activeTab === 'dividers' && (
                  <DividersTab sections={sections} updateSection={updateSection} theme={theme} />
                )}
                {activeTab === 'advanced' && (
                  <AdvancedTab sections={sections} updateSection={updateSection} />
                )}
                {activeTab === 'preset_json' && (
                  <div className="space-y-6">
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <FileJson className="h-5 w-5 text-primary" />
                        <h3 className="text-base font-medium text-foreground">Crear Plantilla</h3>
                      </div>
                      <p className="text-sm text-foreground/60">
                        Pegá solo el JSON con <code className="text-xs bg-muted px-1 py-0.5 rounded">template</code>, <code className="text-xs bg-muted px-1 py-0.5 rounded">sections</code>, <code className="text-xs bg-muted px-1 py-0.5 rounded">theme</code>, <code className="text-xs bg-muted px-1 py-0.5 rounded">visible_sections</code> y, si viene completo, el bloque <code className="text-xs bg-muted px-1 py-0.5 rounded">demo</code> (branding, Bio, galería de 6 y 3 productos). Se aplica únicamente a este negocio.
                      </p>
                    </div>
                    <div className="rounded-lg border border-primary/20 bg-primary/5 p-4 space-y-3">
                      <div className="flex items-start gap-3">
                        <FileText className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                        <div className="space-y-1">
                          <h4 className="text-sm font-medium text-foreground">¿No tenés el JSON listo?</h4>
                          <p className="text-xs text-foreground/60">
                            Completá el formulario, descargalo y compartilo con la IA junto con el prompt. Después pegá acá el JSON que te devuelva y aplicalo.
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-col gap-2">
                        <Button size="sm" onClick={() => setActiveTab('formulario_ia')} className="w-full gap-1.5">
                          <FileText className="h-4 w-4" />
                          Completar formulario con IA
                        </Button>
                        <Button variant="outline" size="sm" asChild className="w-full gap-1.5">
                          <a href="/prompt-cliente-plantilla.md" download="prompt-cliente-plantilla.md">
                            <FileText className="h-4 w-4" />
                            Descargar prompt para IA
                          </a>
                        </Button>
                      </div>
                    </div>
                    <div>
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-2">
                        <label htmlFor="preset-json-textarea" className="text-sm font-medium text-foreground">JSON de plantilla</label>
                        <div>
                          <input
                            ref={presetFileInputRef}
                            type="file"
                            accept=".json,.txt,application/json,text/plain"
                            className="hidden"
                            onChange={handlePresetFileUpload}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => presetFileInputRef.current?.click()}
                            className="w-full sm:w-auto gap-1.5"
                          >
                            <Upload className="h-4 w-4" />
                            Subir plantilla
                          </Button>
                        </div>
                      </div>
                      {presetFileName && (
                        <p className="text-xs text-muted-foreground mb-2">Archivo cargado: {presetFileName}</p>
                      )}
                      <textarea
                        id="preset-json-textarea"
                        placeholder='{\n  "template": "legal",\n  "sections": {...},\n  "theme": {...},\n  "visible_sections": ["header", "hero", ...]\n}'
                        rows={20}
                        className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 resize-y"
                      />
                    </div>
                    <Button variant="outline" onClick={handleDownloadJson} className="w-full gap-1.5">
                      <Download className="h-4 w-4" />
                      Descargar JSON actual
                    </Button>
                    {(demoLoading || demoState) && (
                      <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs text-foreground/70">
                        {demoLoading ? (
                          <span>Leyendo el estado actual de la plantilla demo…</span>
                        ) : demoState ? (
                          <span>
                            Estado actual: Landing {demoState.landing ? (demoState.landing.status === 'published' ? 'publicada' : `en estado ${demoState.landing.status}`) : 'sin crear'} · Branding {demoState.branding ? 'listo' : 'sin crear'} · Bio {demoState.bio_profiles.length} · Productos demo {demoState.demo_products.filter(product => !product.deleted_at).length}/3 · Activos {demoState.active_products}/{demoState.product_limit} · Planes {demoState.services.length}
                          </span>
                        ) : null}
                      </div>
                    )}
                    <Button onClick={handleApplyTemplate} disabled={demoApplying || demoResetting} className="w-full gap-1.5">
                      {demoApplying && <Loader2 className="h-4 w-4 animate-spin" />}
                      Aplicar a esta landing
                    </Button>
                    <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 space-y-3">
                      <div>
                        <h4 className="text-sm font-medium text-destructive">Resetear cuenta a cero</h4>
                        <p className="text-xs text-foreground/60 mt-1">
                          Borra el contenido y el JSON del constructor, y devuelve branding y configuración a sus valores iniciales. Se conservan acceso, usuarios, plan, logo del perfil, medios de pago y dominios personalizados.
                        </p>
                      </div>
                      <Button
                        variant="destructive"
                        onClick={handleResetAccount}
                        disabled={demoResetting || demoApplying}
                        className="w-full gap-1.5"
                      >
                        {demoResetting ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
                        {demoResetting ? 'Reseteando cuenta...' : 'Resetear todo a cero'}
                      </Button>
                    </div>
                    <div className="text-xs text-foreground/50 space-y-1">
                      <p>• La descarga incluye plantilla, secciones, tema, secciones visibles y el bloque demo si se aplicó en esta sesión</p>
                      <p>• Las imágenes se guardan como URLs de Unsplash o Pexels en el bloque demo; no se suben archivos</p>
                      <p>• Solo afecta este negocio, no a otros</p>
                      <p>• Con <code>demo</code> completo se publica la landing y se actualizan branding, Bio, productos demo y planes de forma atómica</p>
                      <p>• Sin <code>demo</code> se mantiene el flujo anterior: aplicar, revisar y guardar desde el constructor</p>
                      <p>• Si ya tenías imágenes propias, te pide confirmación antes de reemplazarlas</p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="mt-5 space-y-3">
              <p className="text-xs text-muted-foreground space-y-1">
                <span className="block">
                  {landing?.status === 'published' ? (
                    <span className="text-emerald-600 font-medium">● Publicada</span>
                  ) : (
                    <span className="text-amber-600 font-medium">● Borrador</span>
                  )}
                </span>
                {sections.maintenance?.enabled && (
                  <span className="block text-amber-600 font-medium">
                    ● Sitio en {sections.maintenance.mode === 'construction' ? 'construcción' : 'mantenimiento'}
                  </span>
                )}
              </p>
              <Button onClick={handleSaveAndClose} disabled={saving} className="w-full gap-1.5">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Guardar cambios
              </Button>
            </div>
          </div>
        )}

        {/* Vista previa — ocupa todo el espacio restante */}
        {activeTab !== 'preset_json' && (
          <div className="flex-1 min-w-0">
            <Card className="lg:sticky lg:top-4 shadow-[0_8px_30px_rgba(0,0,0,.05)]">
              <CardContent className="p-0 overflow-hidden">
                <div className="bg-muted/30 px-6 py-3 border-b">
                  <span className="text-xs font-medium text-muted-foreground">Vista previa</span>
                </div>
                <div data-preview-container className="h-[600px] overflow-auto">
                  <PreviewPanel sections={sections} theme={theme} template={template} slug={slug} logoUrl={logoUrl} visibleSections={visibleSections} previewMaintenance={activeTab === 'maintenance'} />
                </div>
              </CardContent>
            </Card>
          </div>
        )}

      </div>
      )}
    </div>
  );
}