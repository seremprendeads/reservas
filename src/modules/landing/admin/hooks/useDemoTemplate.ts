import { useCallback, useState } from 'react';
import { authInvoke, describeFunctionError } from '../../../../pages/admin/helpers';
import type { TemplateBackgrounds } from '../../lib/demo-template-security';

export interface DemoProductState {
  id: string;
  demo_key: string;
  name: string;
  price: number;
  image: string | null;
  images: string[];
  is_active: boolean;
  deleted_at: string | null;
  sort_order: number;
}

export interface DemoTemplateState {
  landing: {
    id: string;
    slug: string;
    status: string;
    template: string;
    logo_url: string | null;
    updated_at: string | null;
  } | null;
  branding: {
    logo_url: string | null;
    background_image_url: string | null;
    title: string | null;
    subtitle: string | null;
    primary_color: string | null;
    font_heading: string | null;
    font_body: string | null;
    updated_at: string | null;
  } | null;
  bio_profiles: {
    id: string;
    slug: string;
    avatar_url: string | null;
    bg_image_url: string | null;
    bg_type: string | null;
    primary_color: string | null;
    updated_at: string | null;
  }[];
  demo_products: DemoProductState[];
  services: {
    id: string;
    landing_plan_index: number;
    name: string;
    price: number;
    sort_order: number;
  }[];
  product_limit: number;
  active_products: number;
}

export interface DemoApplyResult {
  ok: boolean;
  cancelled?: boolean;
  requiresConfirmation?: boolean;
  message?: string;
  result?: Record<string, unknown>;
  state?: DemoTemplateState;
}

async function readFunctionErrorBody(error: unknown): Promise<Record<string, unknown> | null> {
  const context = (error as { context?: Response } | null)?.context;
  if (context && typeof context.json === 'function') {
    try {
      return (await context.clone().json()) as Record<string, unknown>;
    } catch {
      // El body no era JSON.
    }
  }
  return null;
}

export function useDemoTemplate() {
  const [state, setState] = useState<DemoTemplateState | null>(null);
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async (): Promise<DemoTemplateState | null> => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: fnError } = await authInvoke('admin-demo-template', { action: 'get' });
      if (fnError || !data?.success) {
        throw new Error(
          (data as { error?: string } | undefined)?.error
            || await describeFunctionError(fnError, 'No se pudo leer el estado de la plantilla demo.'),
        );
      }
      const nextState = (data as { state?: DemoTemplateState }).state ?? null;
      setState(nextState);
      return nextState;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo leer el estado de la plantilla demo.');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const apply = useCallback(async (rawTemplate: unknown, confirmOverwrite = false): Promise<DemoApplyResult> => {
    setApplying(true);
    setError(null);
    try {
      const { data, error: fnError } = await authInvoke('admin-demo-template', {
        action: 'apply',
        template: rawTemplate,
        confirm_overwrite: confirmOverwrite,
      });

      if (fnError || !data?.success) {
        const body = await readFunctionErrorBody(fnError);
        const payload = body ?? ((data as Record<string, unknown> | undefined) ?? {});
        const message = typeof payload.error === 'string'
          ? payload.error
          : await describeFunctionError(fnError, 'No se pudo aplicar la plantilla demo.');

        if (payload.requires_confirmation === true && !confirmOverwrite) {
          return { ok: false, requiresConfirmation: true, message };
        }

        setError(message);
        return { ok: false, message };
      }

      const nextState = (data as { state?: DemoTemplateState }).state;
      setState(prev => nextState ?? prev);
      return {
        ok: true,
        result: (data as { result?: Record<string, unknown> }).result,
        state: nextState,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudo aplicar la plantilla demo.';
      setError(message);
      return { ok: false, message };
    } finally {
      setApplying(false);
    }
  }, []);

  const applyWithConfirmation = useCallback(async (rawTemplate: unknown): Promise<DemoApplyResult> => {
    const first = await apply(rawTemplate, false);
    if (!first.requiresConfirmation) return first;

    const confirmed = window.confirm(
      first.message
        || 'Ya tenés imágenes propias cargadas. ¿Querés reemplazarlas por las de la plantilla demo?',
    );
    if (!confirmed) return { ok: false, cancelled: true };

    return apply(rawTemplate, true);
  }, [apply]);

  const applyBackgrounds = useCallback(async (
    backgrounds: TemplateBackgrounds,
    confirmOverwrite = false,
  ): Promise<DemoApplyResult> => {
    setApplying(true);
    setError(null);
    try {
      const { data, error: fnError } = await authInvoke('admin-demo-template', {
        action: 'apply_backgrounds',
        ...backgrounds,
        confirm_overwrite: confirmOverwrite,
      });

      if (fnError || !data?.success) {
        const body = await readFunctionErrorBody(fnError);
        const payload = body ?? ((data as Record<string, unknown> | undefined) ?? {});
        const message = typeof payload.error === 'string'
          ? payload.error
          : await describeFunctionError(fnError, 'No se pudieron aplicar los fondos.');

        if (payload.requires_confirmation === true && !confirmOverwrite) {
          return { ok: false, requiresConfirmation: true, message };
        }

        setError(message);
        return { ok: false, message };
      }

      const nextState = (data as { state?: DemoTemplateState }).state;
      setState(prev => nextState ?? prev);
      return { ok: true, state: nextState };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudieron aplicar los fondos.';
      setError(message);
      return { ok: false, message };
    } finally {
      setApplying(false);
    }
  }, []);

  const applyBackgroundsWithConfirmation = useCallback(async (
    backgrounds: TemplateBackgrounds,
  ): Promise<DemoApplyResult> => {
    const first = await applyBackgrounds(backgrounds, false);
    if (!first.requiresConfirmation) return first;

    const confirmed = window.confirm(
      first.message
        || 'Ya tenés imágenes propias cargadas. ¿Querés reemplazarlas por las del template?',
    );
    if (!confirmed) return { ok: false, cancelled: true };

    return applyBackgrounds(backgrounds, true);
  }, [applyBackgrounds]);

  const resetAccount = useCallback(async (): Promise<DemoApplyResult> => {
    setResetting(true);
    setError(null);
    try {
      const { data, error: fnError } = await authInvoke('admin-demo-template', {
        action: 'reset',
        confirm_reset: true,
      });

      if (fnError || !data?.success) {
        const body = await readFunctionErrorBody(fnError);
        const payload = body ?? ((data as Record<string, unknown> | undefined) ?? {});
        const message = typeof payload.error === 'string'
          ? payload.error
          : await describeFunctionError(fnError, 'No se pudo resetear la cuenta.');

        setError(message);
        return { ok: false, message };
      }

      const nextState = (data as { state?: DemoTemplateState }).state;
      setState(prev => nextState ?? prev);
      return {
        ok: true,
        result: (data as { result?: Record<string, unknown> }).result,
        state: nextState,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudo resetear la cuenta.';
      setError(message);
      return { ok: false, message };
    } finally {
      setResetting(false);
    }
  }, []);

  return {
    state,
    loading,
    applying,
    resetting,
    error,
    refresh,
    applyWithConfirmation,
    applyBackgroundsWithConfirmation,
    resetAccount,
    setError,
  };
}
