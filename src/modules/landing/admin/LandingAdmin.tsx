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
import { HERO_TEMPLATE_LABELS, migrateHeroData, type HeroData, type HeroTemplate } from '../sections/hero/types';
import { parseLandingTemplateJson } from '../lib/template-security';
import { parseDemoTemplateJson, validateTemplateBackgrounds, type DemoBlock } from '../lib/demo-template-security';
import { ClientFormPage } from './components/ClientFormPage';
import { SpaDemoTemplatePicker } from './components/SpaDemoTemplatePicker';
import type { SpaDemoTemplate } from './lib/spa-demo-templates';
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

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'undefined';
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj)
    .filter(key => obj[key] !== undefined)
    .sort()
    .map(key => `${JSON.stringify(key)}:${stableStringify(obj[key])}`)
    .join(',')}}`;
}

function getHeroData(sections: LandingSections): HeroData {
  const h = sections.hero as Record<string, unknown>;
  if (h.hero_template) return h as unknown as HeroData;
  return migrateHeroData(h);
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
    refresh: refreshDemoState,
    applyWithConfirmation: applyDemoWithConfirmation,
    applyBackgroundsWithConfirmation: applyTemplateBackgroundsWithConfirmation,
  } = useDemoTemplate();

  const [localActiveTab, setLocalActiveTab] = useState<AdminTab | null>(null);
  const [appliedDemo, setAppliedDemo] = useState<DemoBlock | null>(null);
  const [originalHero, setOriginalHero] = useState<LandingSections['hero'] | null>(null);
  const [presetFileName, setPresetFileName] = useState('');
  const [applyingDemoTemplateId, setApplyingDemoTemplateId] = useState<string | null>(null);
  const [savingPreset, setSavingPreset] = useState(false);
  const presetFileInputRef = useRef<HTMLInputElement | null>(null);
  const activeTab = externalActiveTab !== undefined ? externalActiveTab : localActiveTab;
  const setActiveTab = externalSetActiveTab ?? setLocalActiveTab;
  const heroData = getHeroData(sections);
  const originalTemplate = originalHero?.hero_template as HeroTemplate | undefined;
  const originalTemplateLabel = originalTemplate && originalTemplate in HERO_TEMPLATE_LABELS
    ? HERO_TEMPLATE_LABELS[originalTemplate]
    : '';
  const hasOriginalHeroChanges = Boolean(
    originalHero && stableStringify(heroData) !== stableStringify(originalHero),
  );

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

  const applyTemplateText = async (
    text: string,
    options?: { clearTextarea?: boolean; saveAfterApply?: boolean },
  ): Promise<boolean> => {
    const result = parseLandingTemplateJson(text);
    if (!result.ok) { alert(result.error); return false; }

    const demoResult = parseDemoTemplateJson(text);
    if (!demoResult.ok) { alert(demoResult.error); return false; }

    let rawTemplate: unknown;
    try {
      rawTemplate = JSON.parse(text);
    } catch {
      alert('JSON inválido.');
      return false;
    }

    const backgroundsResult = validateTemplateBackgrounds(rawTemplate);
    if (!backgroundsResult.ok) { alert(backgroundsResult.error); return false; }
    const backgrounds = backgroundsResult.value;
    const hasBackgrounds = Boolean(
      backgrounds.branding_background_url || backgrounds.bio_background_url,
    );

    const warningText = result.warnings.length
      ? `\n\nAvisos de seguridad:\n${result.warnings.slice(0, 6).join('\n')}${result.warnings.length > 6 ? '\n…' : ''}`
      : '';

    const clearForm = () => {
      if (options?.clearTextarea === false) return;
      const ta = document.getElementById('preset-json-textarea') as HTMLTextAreaElement | null;
      if (ta) ta.value = '';
      setPresetFileName('');
    };

    if (demoResult.demo) {
      if (!business?.id) { alert('No hay un negocio activo.'); return false; }

      const applied = await applyDemoWithConfirmation(rawTemplate);
      if (applied.cancelled) return false;
      if (!applied.ok) {
        alert(applied.message || 'No se pudo aplicar la plantilla demo.');
        return false;
      }

      setAppliedDemo(demoResult.demo);
      const templateHero = result.value.sections?.hero;
      if (templateHero) {
        setOriginalHero(templateHero);
        saveHeroBaseline(business.id, templateHero);
      }
      clearBrandingCache();
      await reloadLanding();
      clearForm();
      if (options?.saveAfterApply) {
        setSaveMessage({
          type: 'success',
          text: `Plantilla demo aplicada y publicada.${warningText}`,
        });
      } else {
        alert(
          `Plantilla demo aplicada: la landing quedó publicada y se actualizaron branding, Bio, productos demo y planes.${warningText}`,
        );
      }
      return true;
    }

    let backgroundsApplied = false;
    if (hasBackgrounds) {
      if (!business?.id) { alert('No hay un negocio activo.'); return false; }
      const appliedBackgrounds = await applyTemplateBackgroundsWithConfirmation(backgrounds);
      if (appliedBackgrounds.cancelled) return false;
      if (!appliedBackgrounds.ok) {
        alert(appliedBackgrounds.message || 'No se pudieron aplicar los fondos.');
        return false;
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

    if (options?.saveAfterApply) {
      const saved = await handleSave({
        ...(result.value.template ? { template: result.value.template } : {}),
        ...(result.value.sections ? { sections: result.value.sections } : {}),
        ...(result.value.theme ? { theme: result.value.theme } : {}),
        ...(result.value.visible_sections ? { visible_sections: result.value.visible_sections } : {}),
        ...(templateLogo ? { logo_url: templateLogo } : {}),
      });
      if (!saved) return false;
      const backgroundText = backgroundsApplied ? ' Fondos de Reservas y Bio actualizados.' : '';
      setSaveMessage({
        type: 'success',
        text: `Plantilla aplicada, guardada y publicada.${backgroundText}${warningText}`,
      });
      clearForm();
      return true;
    }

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
    clearForm();
    return true;
  };

  const handleApplyPresetTemplate = async (preset: SpaDemoTemplate) => {
    if (!business?.id) {
      alert('No hay un negocio activo.');
      return;
    }
    if (demoApplying || applyingDemoTemplateId) return;

    setApplyingDemoTemplateId(preset.id);
    try {
      let text = '';
      try {
        const response = await fetch(preset.templateUrl, { cache: 'force-cache' });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        text = await response.text();
      } catch {
        alert('No se pudo cargar la plantilla demo. Intentá nuevamente.');
        return;
      }
      await applyTemplateText(text, { clearTextarea: false });
    } finally {
      setApplyingDemoTemplateId(null);
    }
  };

  const handleSaveAndClose = async () => {
    if (activeTab === 'preset_json') {
      const ta = document.getElementById('preset-json-textarea') as HTMLTextAreaElement | null;
      const text = ta?.value.trim() || '';
      if (text) {
        if (saving || savingPreset || demoApplying) return;
        setSavingPreset(true);
        try {
          const applied = await applyTemplateText(text, { saveAfterApply: true });
          if (applied) setActiveTab(null);
        } finally {
          setSavingPreset(false);
        }
        return;
      }
    }

    const saved = await handleSave();
    if (saved) setActiveTab(null);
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
                    <SpaDemoTemplatePicker
                      applyingId={applyingDemoTemplateId}
                      disabled={demoApplying || applyingDemoTemplateId !== null}
                      onApply={handleApplyPresetTemplate}
                    />
                    <div className="h-px bg-border" />
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <FileJson className="h-5 w-5 text-primary" />
                        <h3 className="text-base font-medium text-foreground">Crear Plantilla</h3>
                      </div>
                      <p className="text-sm text-foreground/60">
                        Usala para comenzar una landing desde cero o para resetearla y que todo vuelva a los estilos y branding originales de la plantilla.
                      </p>
                      <p className="text-sm text-foreground/60 mt-2">
                        Pegá solo el JSON con <code className="text-xs bg-muted px-1 py-0.5 rounded">template</code>, <code className="text-xs bg-muted px-1 py-0.5 rounded">sections</code>, <code className="text-xs bg-muted px-1 py-0.5 rounded">theme</code>, <code className="text-xs bg-muted px-1 py-0.5 rounded">visible_sections</code> y, si viene completo, el bloque <code className="text-xs bg-muted px-1 py-0.5 rounded">demo</code> (branding, Bio, galería de 6 y 3 productos). Se aplica únicamente a este negocio.
                      </p>
                    </div>
                    {hasOriginalHeroChanges && originalHero && (
                      <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 space-y-3">
                        <div className="space-y-1">
                          <p className="text-sm font-medium text-foreground">Volver a la cabecera original</p>
                          <p className="text-xs text-muted-foreground">
                            {originalTemplateLabel
                              ? `La cabecera original traía el estilo "${originalTemplateLabel}".`
                              : 'La cabecera original traía otra configuración.'}
                            {' '}Podés restaurar el estilo y el contenido original de la cabecera.
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => updateSection('hero', originalHero)}
                          className="w-full gap-1.5"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Volver al original
                        </Button>
                      </div>
                    )}
                    <Button size="sm" onClick={() => setActiveTab('formulario_ia')} className="w-full gap-1.5">
                      <FileText className="h-4 w-4" />
                      Crear Plantilla con Formulario archivo .json
                    </Button>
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
                    <div className="text-xs text-foreground/50 space-y-1">
                      <p>• La descarga incluye plantilla, secciones, tema, secciones visibles y el bloque demo si se aplicó en esta sesión</p>
                      <p>• Las imágenes se guardan como URLs de Unsplash o Pexels en el bloque demo; no se suben archivos</p>
                      <p>• Solo afecta este negocio, no a otros</p>
                      <p>• Con <code>demo</code> completo se publica la landing y se actualizan branding, Bio, productos demo y planes de forma atómica</p>
                      <p>• Sin <code>demo</code>, al guardar cambios se publica la landing con la plantilla pegada</p>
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
              <Button onClick={handleSaveAndClose} disabled={saving || savingPreset || demoApplying} className="w-full gap-1.5">
                {saving || savingPreset ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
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