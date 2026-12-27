import { useState, useEffect } from 'react';
import { X, Copy, Check, Gift } from 'lucide-react';
import type { LandingPopupPromotion, LandingTheme } from '../types';
import { withAlphaHex } from '../../../lib/color';

interface MarketingPopupProps {
  promotion: LandingPopupPromotion;
  theme: LandingTheme;
  customClass?: string;
}

const DISMISSED_KEY = 'landing_popup_dismissed';

/**
 * Popup de marketing del sitio. Muestra la promoción que el negocio eligió en
 * "Promociones y ofertas" (imagen + código para copiar). No tiene botón de
 * compra: el cliente copia el código y lo usa en la Tienda o al reservar.
 */
export function MarketingPopup({ promotion, theme, customClass }: MarketingPopupProps) {
  const [visible, setVisible] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (sessionStorage.getItem(DISMISSED_KEY)) return;

    const target = document.querySelector('[data-preview-container]');
    const scrollEl = target || window;

    const checkScroll = () => {
      const max = target
        ? target.scrollHeight - target.clientHeight
        : document.documentElement.scrollHeight - window.innerHeight;
      const pct = max > 0
        ? ((target ? target.scrollTop : window.scrollY) / max) * 100
        : 100;
      if (pct > 30) {
        setVisible(true);
        scrollEl.removeEventListener('scroll', checkScroll);
      }
    };

    scrollEl.addEventListener('scroll', checkScroll, { passive: true });
    return () => scrollEl.removeEventListener('scroll', checkScroll);
  }, []);

  const close = () => {
    setVisible(false);
    sessionStorage.setItem(DISMISSED_KEY, '1');
  };

  const copy = async () => {
    const code = promotion.code;
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = code;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!visible) return null;

  const accent = theme.primary_color || '#059669';
  const useText =
    promotion.applies_to === 'shop'
      ? 'en la tienda'
      : promotion.applies_to === 'reservas'
        ? 'al reservar'
        : 'en la tienda o al reservar';

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4" onClick={close}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />

      <div
        onClick={e => e.stopPropagation()}
        className={`${customClass ? `${customClass} ` : ''}relative w-full max-w-sm overflow-hidden rounded-2xl${customClass ? '' : ' bg-white'} shadow-2xl animate-in fade-in zoom-in-95 duration-300`}
      >
        <button
          onClick={close}
          aria-label="Cerrar"
          className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/40 text-white transition-colors hover:bg-black/60"
        >
          <X className="h-4 w-4" />
        </button>

        <img
          src={promotion.image_url}
          alt={promotion.name || 'Promoción'}
          className="max-h-[55vh] w-full bg-gray-50 object-contain"
        />

        <div className="space-y-3 p-5">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
              style={{ backgroundColor: withAlphaHex(accent, '1a'), color: accent }}
            >
              <Gift className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              {promotion.name && (
                <p className="truncate text-sm font-bold text-gray-900">{promotion.name}</p>
              )}
              <p className="text-xs text-gray-500">
                Copiá el código y usalo {useText}.
              </p>
            </div>
          </div>

          {promotion.description && (
            <p className="text-sm leading-relaxed text-gray-600">{promotion.description}</p>
          )}

          <div className="flex items-center gap-2">
            <code className="flex-1 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 text-center font-mono text-base font-semibold tracking-wider text-gray-900">
              {promotion.code}
            </code>
            <button
              type="button"
              onClick={copy}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: accent }}
            >
              {copied
                ? <><Check className="h-3.5 w-3.5" />Copiado</>
                : <><Copy className="h-3.5 w-3.5" />Copiar</>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
