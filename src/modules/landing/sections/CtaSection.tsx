import { ArrowRight } from 'lucide-react';
import type { LandingSections, LandingTheme } from '../types';
import { fontSize } from '../lib/font-size';
import { textStyleExtras } from '../lib/text-style';
import { whatsappLinkFor } from '../lib/landing-utils';
import { sanitizeCssClassList } from '../lib/custom-code';
import { sectionBgStyle, classPatternLayerStyle } from '../lib/section-bg';
import { ParallaxImage } from '../components/ParallaxImage';
import { withAlphaHex } from '../../../lib/color';

type TemplateStyles = { sectionSpacing: string; buttonRadius: string };

interface CtaSectionProps {
  cta: LandingSections['cta'];
  logoUrl: string | null;
  logoShape?: 'circle' | 'square';
  theme: LandingTheme;
  ts: TemplateStyles;
  headingStyle: React.CSSProperties;
  bodyStyle: React.CSSProperties;
  whatsapp: string;
  reservasUrl?: string | null;
  parallax?: boolean;
}

export function CtaSection({ cta, logoUrl, logoShape, theme, ts, headingStyle, bodyStyle, whatsapp, reservasUrl, parallax }: CtaSectionProps) {
  const customClass = sanitizeCssClassList(cta.custom_class);
  const buttonBackground = theme.cta_button_bg || `linear-gradient(135deg, ${theme.button_color}, ${theme.secondary_color})`;
  // El botón lleva a la página de reservas si el negocio tiene el módulo
  // habilitado (sin importar la acción elegida); si no, abre WhatsApp con el
  // mensaje de reserva o de información según la acción configurada.
  const message = cta.button_action === 'info' ? 'Hola! Quiero recibir información' : 'Hola! Quiero reservar un turno';
  const whatsappHref = whatsapp ? whatsappLinkFor(whatsapp, message) : '';
  const href = reservasUrl || whatsappHref;

  return (
    <section id="contacto" className={`${customClass ? `${customClass} ` : ''}${ts.sectionSpacing} px-5 sm:px-8 lg:px-12 relative overflow-hidden`}
      style={customClass ? classPatternLayerStyle(theme, 'cta_bg', theme.cta_bg_color, !!cta.image_url, customClass) : sectionBgStyle(theme, 'cta_bg', theme.cta_bg_color, !!cta.image_url)}>
      {cta.image_url && (
        <ParallaxImage imageUrl={cta.image_url} backgroundPosition={cta.background_position} enabled={parallax}>
          <div className="absolute inset-0" style={{ backgroundColor: cta.overlay_color, opacity: cta.overlay_opacity / 100 }} />
        </ParallaxImage>
      )}
      <div className="max-w-3xl mx-auto text-center relative z-10">
        {logoUrl && (
          <img
            src={logoUrl}
            alt=""
            className={
              logoShape === 'square'
                ? 'h-28 sm:h-36 w-auto max-w-[380px] rounded-2xl object-contain mx-auto mb-8'
                : 'h-28 w-28 sm:h-36 sm:w-36 rounded-full object-cover mx-auto mb-8'
            }
          />
        )}
        <h2 style={{ ...headingStyle, color: theme.cta_title_color || '#ffffff', fontWeight: 700, fontSize: fontSize(theme.cta_title_size), ...textStyleExtras(theme, 'cta_title') }} className="text-4xl sm:text-5xl tracking-tight mb-6">
          {cta.title}
        </h2>
        <p style={{ ...bodyStyle, color: theme.cta_text_color || 'rgba(255,255,255,0.7)', fontSize: fontSize(theme.cta_text_size), ...textStyleExtras(theme, 'cta_text') }} className="text-base sm:text-lg mb-10 leading-relaxed">
          {cta.description}
        </p>
        <a href={href || undefined}
          className={`relative inline-flex items-center px-10 py-5 ${theme.button_border_radius} font-medium text-lg text-white transition-all duration-200 hover:shadow-xl hover:scale-[1.02] active:scale-[0.98]`}
          style={{
            background: buttonBackground,
            boxShadow: `0 8px 30px ${withAlphaHex(theme.button_color, '30')}`,
            color: theme.cta_button_color || undefined,
            fontSize: fontSize(theme.cta_button_size),
            ...textStyleExtras(theme, 'cta_button'),
          }}>
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 ${theme.button_border_radius} animate-whatsapp-pulse motion-reduce:animate-none`}
            style={{ background: buttonBackground }}
          />
          <span className="relative z-10 inline-flex items-center">
            {cta.button_text || 'Reservar ahora'}
            <ArrowRight className="h-5 w-5 ml-2" />
          </span>
        </a>
      </div>
    </section>
  );
}