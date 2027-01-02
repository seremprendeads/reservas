import { useState, useCallback, useEffect } from 'react';
import { type Business } from '../../../../lib/supabase';
import { authInvoke, describeFunctionError } from '../../../../pages/admin/helpers';
import type { LandingSections, LandingPage, LandingTheme, LandingTemplate } from '../../types';
import { DEFAULT_SECTIONS, DEFAULT_THEME, mergeSections } from '../../config';
import { SECTION_DEFINITIONS } from '../../types';

interface UseLandingCrudOptions {
  business: Business | null;
}

interface LandingSaveOverrides {
  sections?: LandingSections;
  theme?: LandingTheme;
  template?: LandingTemplate;
  visible_sections?: string[];
  logo_url?: string | null;
}

interface UseLandingCrudResult {
  landing: LandingPage | null;
  sections: LandingSections;
  theme: LandingTheme;
  template: LandingTemplate;
  visibleSections: string[];
  logoUrl: string;
  slug: string;
  loading: boolean;
  saving: boolean;
  saveMessage: { type: 'success' | 'error'; text: string } | null;
  setSections: React.Dispatch<React.SetStateAction<LandingSections>>;
  setTheme: React.Dispatch<React.SetStateAction<LandingTheme>>;
  setTemplate: React.Dispatch<React.SetStateAction<LandingTemplate>>;
  setVisibleSections: React.Dispatch<React.SetStateAction<string[]>>;
  setLogoUrl: React.Dispatch<React.SetStateAction<string>>;
  setSaveMessage: React.Dispatch<React.SetStateAction<{ type: 'success' | 'error'; text: string } | null>>;
  updateSection: (key: string, value: unknown) => void;
  updateTheme: (key: string, value: string) => void;
  toggleVisibleSection: (key: string) => void;
  handleSave: (overrides?: LandingSaveOverrides) => Promise<string | null>;
  handlePublish: () => Promise<void>;
  syncThemeToModules: (
    theme: LandingTheme,
    sections?: LandingSections,
    logoUrl?: string | null,
  ) => Promise<{ ok: boolean; message?: string }>;
  reloadLanding: () => Promise<void>;
  clearBrandingCache: () => void;
}

function clearBookingBrandingCache() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('reservas_branding_')) localStorage.removeItem(key);
    }
  } catch {
    // Sin acceso a localStorage: no es bloqueante
  }
}

export function useLandingCrud({ business }: UseLandingCrudOptions): UseLandingCrudResult {
  const [landing, setLanding] = useState<LandingPage | null>(null);
  const [sections, setSections] = useState<LandingSections>(DEFAULT_SECTIONS);
  const [theme, setTheme] = useState<LandingTheme>(DEFAULT_THEME);
  const [template, setTemplate] = useState<LandingTemplate>('creative');
  const [visibleSections, setVisibleSections] = useState<string[]>(
    SECTION_DEFINITIONS.map(s => s.key)
  );
  const [logoUrl, setLogoUrl] = useState('');
  const [slug, setSlug] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadLanding = useCallback(async () => {
    if (!business?.id) return;
    setLoading(true);
    try {
      // Antes esto leia landing_pages con la clave publica, que dejaba ver los
      // borradores de cualquier negocio. Ahora pasa por admin-manage-landing,
      // que deduce el negocio del token.
      const { data: res } = await authInvoke('admin-manage-landing', { action: 'get' });
      const data = (res?.landing ?? null) as LandingPage | null;

      if (data) {
        setLanding(data);
        const loadedSections = data.sections as unknown as LandingSections;
        setSections(mergeSections(loadedSections));
        setTheme({ ...DEFAULT_THEME, ...(data.theme as unknown as LandingTheme) });
        setTemplate((data.template as LandingTemplate) || 'creative');
        setLogoUrl(data.logo_url || '');
        if (data.visible_sections) {
          // Se respeta tal cual lo guardado: antes se volvian a agregar todas
          // las secciones que faltaban, asi que desmarcar una (ej. Banner o
          // Tienda) no se podia guardar porque al recargar reaparecia marcada.
          setVisibleSections(data.visible_sections as string[]);
        }
      } else {
        setLanding(null);
        setSections(DEFAULT_SECTIONS);
        setTheme(DEFAULT_THEME);
        setTemplate('creative');
        setVisibleSections(SECTION_DEFINITIONS.map(s => s.key));
        setLogoUrl(business.logo_url || '');
      }
      setSlug(business.slug || '');
    } finally {
      setLoading(false);
    }
  }, [business?.id, business?.slug, business?.logo_url]);

  useEffect(() => {
    if (business?.id) loadLanding();
  }, [business?.id, loadLanding]);

  const updateSection = useCallback((key: string, value: unknown) => {
    setSections(prev => ({ ...prev, [key]: value }));
  }, []);

  const updateTheme = useCallback((key: string, value: string) => {
    setTheme(prev => ({ ...prev, [key]: value }));
  }, []);

  const toggleVisibleSection = useCallback((key: string) => {
    setVisibleSections(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  }, []);

  const handleSave = useCallback(async (overrides?: LandingSaveOverrides): Promise<string | null> => {
    if (!business?.id) return null;
    setSaving(true);
    setSaveMessage(null);
    try {
      const nextSections = overrides?.sections ?? sections;
      const nextTheme = overrides?.theme ?? theme;
      const nextTemplate = overrides?.template ?? template;
      const nextVisibleSections = overrides?.visible_sections ?? visibleSections;
      const nextLogoUrl = overrides?.logo_url !== undefined ? overrides.logo_url : logoUrl;
      // Guardar publica directo: no hay borrador ni boton aparte. Cada cambio
      // queda online al instante. La funcion decide sola si crea o actualiza,
      // buscando la landing por negocio, asi que el panel no manda ningun id.
      const { data: res, error } = await authInvoke('admin-manage-landing', {
        action: 'publish',
        sections: nextSections,
        theme: nextTheme,
        template: nextTemplate,
        visible_sections: nextVisibleSections,
        logo_url: nextLogoUrl || null,
      });

      if (error || !res?.success) {
        throw new Error((res as { error?: string } | undefined)?.error || await describeFunctionError(error, 'No se pudo guardar. Intentá de nuevo.'));
      }

      const synced = Boolean((res as { synced?: unknown } | undefined)?.synced);
      if (synced) clearBookingBrandingCache();
      await loadLanding();
      setSaveMessage({
        type: 'success',
        text: synced ? 'Guardado y publicado. Estilos y planes sincronizados.' : 'Guardado y publicado',
      });
      return res.id || null;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al guardar';
      setSaveMessage({ type: 'error', text: msg });
      console.error('Save error:', err);
      return null;
    } finally {
      setSaving(false);
    }
  }, [business?.id, sections, theme, template, visibleSections, logoUrl, loadLanding]);

  const handlePublish = useCallback(async () => {
    if (!business?.id) return;
    setSaving(true);
    setSaveMessage(null);
    try {
      const { data: res, error } = await authInvoke('admin-manage-landing', {
        action: 'publish',
        sections, theme, template,
        visible_sections: visibleSections,
        logo_url: logoUrl || null,
      });

      if (error || !res?.success) {
        throw new Error((res as { error?: string } | undefined)?.error || await describeFunctionError(error, 'No se pudo publicar. Intentá de nuevo.'));
      }

      const synced = Boolean((res as { synced?: unknown } | undefined)?.synced);
      if (synced) clearBookingBrandingCache();
      await loadLanding();
      setSaveMessage({
        type: 'success',
        text: synced
          ? 'Landing publicada con estilos y planes sincronizados'
          : 'Landing publicada correctamente',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al publicar';
      setSaveMessage({ type: 'error', text: msg });
      console.error('Publish error:', err);
    } finally {
      setSaving(false);
    }
  }, [business?.id, sections, theme, template, visibleSections, logoUrl, loadLanding]);

  const syncThemeToModules = useCallback(async (
    nextTheme: LandingTheme,
    nextSections?: LandingSections,
    nextLogoUrl?: string | null,
  ): Promise<{ ok: boolean; message?: string }> => {
    try {
      const { data: res, error } = await authInvoke('admin-manage-landing', {
        action: 'sync_theme',
        theme: nextTheme,
        ...(nextSections ? { sections: nextSections } : {}),
        logo_url: nextLogoUrl || null,
      });
      if (error || !res?.success) {
        const message = (res as { error?: string } | undefined)?.error
          || await describeFunctionError(error, 'No se pudieron sincronizar los estilos.');
        return { ok: false, message };
      }
      clearBookingBrandingCache();
      return { ok: true };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Error de conexión' };
    }
  }, []);

  return {
    landing,
    sections,
    theme,
    template,
    visibleSections,
    logoUrl,
    slug,
    loading,
    saving,
    saveMessage,
    setSections,
    setTheme,
    setTemplate,
    setVisibleSections,
    setLogoUrl,
    setSaveMessage,
    updateSection,
    updateTheme,
    toggleVisibleSection,
    handleSave,
    handlePublish,
    syncThemeToModules,
    reloadLanding: loadLanding,
    clearBrandingCache: clearBookingBrandingCache,
  };
}