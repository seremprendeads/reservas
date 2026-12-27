import { Sparkles } from 'lucide-react';
import type { HeroImageData } from './types';
import type { LandingTheme } from '../../types';
import type { TEMPLATE_STYLES } from '../../config';
import { fontSize } from '../../lib/font-size';
import { textStyleExtras } from '../../lib/text-style';
import { heroTitleGradientStyle } from '../../lib/title-gradient';
import { cssGradient } from '../../lib/section-bg';
import { safeHref } from '../../lib/url-safety';
import { ParallaxImage } from '../../components/ParallaxImage';
import { withAlphaHex } from '../../../../lib/color';

type TemplateStyles = typeof TEMPLATE_STYLES['creative'];

interface HeroImageProps {
  data: HeroImageData;
  theme: LandingTheme;
  ts: TemplateStyles;
  headingStyle: React.CSSProperties;
  bodyStyle: React.CSSProperties;
  handleSmoothScroll: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  parallax?: boolean;
  customClass?: string;
}

export function HeroImage({ data, theme, ts, headingStyle, bodyStyle, handleSmoothScroll, parallax, customClass }: HeroImageProps) {
  const hasBgImage = !!data.background_image;
  // El color de la sección (hero_*) pisa al que el propio Hero tenía guardado.
  const titleColor = theme.hero_title_color || data.title_color || (hasBgImage ? '#ffffff' : theme.text_color);
  const subtitleColor = theme.hero_subtitle_color || data.subtitle_color || (hasBgImage ? 'rgba(255,255,255,0.65)' : '#666666');
  const descriptionColor = theme.hero_text_color || data.description_color || (hasBgImage ? 'rgba(255,255,255,0.5)' : '#888888');
  const titleGradient = heroTitleGradientStyle(theme, titleColor);
  const bgGradient = cssGradient({
    enabled: !!data.background_gradient_enabled,
    from: data.background_gradient_from_color,
    mid: data.background_gradient_mid_color,
    to: data.background_gradient_to_color,
    angle: data.background_gradient_angle,
    fallback: data.background_color,
  });

  return (
    <section id="inicio" className={`${customClass ? `${customClass} ` : ''}relative overflow-hidden pt-24 pb-20 px-4`}>
      {hasBgImage && (
        <ParallaxImage imageUrl={data.background_image} backgroundPosition={data.background_position} enabled={parallax}>
          <div className="absolute inset-0" style={{ backgroundColor: data.background_color, opacity: data.overlay_opacity / 100 }} />
        </ParallaxImage>
      )}
      {!hasBgImage && !customClass && (
        <div className="absolute inset-0" style={{ backgroundColor: data.background_color, ...(bgGradient ? { backgroundImage: bgGradient } : {}) }} />
      )}
      <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
        {/* Mobile: columna simple → texto, imagen, botones.
            Desktop (lg+): grilla 2x2 → texto y botones en la columna izquierda,
            imagen ocupando ambas filas a la derecha. */}
        <div className="flex flex-col gap-10 lg:grid lg:grid-cols-2 lg:grid-rows-[auto_auto] lg:gap-x-16 lg:gap-y-8">

          {/* TEXTO */}
          <div className="text-center sm:text-left lg:col-start-1 lg:row-start-1 lg:self-end">
            {data.logo_url && (
              <div className="mb-6 flex flex-col items-center sm:items-start gap-2">
                <img src={data.logo_url} alt="" className={data.logo_shape === 'circle' ? 'h-12 w-12 sm:h-14 sm:w-14 rounded-full object-cover' : 'h-12 sm:h-14 w-auto max-w-[200px] rounded-2xl object-contain'} />
                {data.logo_caption && (
                  <span style={{ ...bodyStyle, color: data.logo_caption_color || (hasBgImage ? 'rgba(255,255,255,0.5)' : '#888888'), fontSize: data.logo_caption_size ? `${data.logo_caption_size}px` : undefined, fontWeight: data.logo_caption_weight || undefined, fontStyle: data.logo_caption_italic ? 'italic' : undefined, textTransform: (data.logo_caption_transform as React.CSSProperties['textTransform']) || undefined }} className="text-xs sm:text-sm tracking-wide">
                    {data.logo_caption}
                  </span>
                )}
              </div>
            )}
            <h1 style={{ ...headingStyle, color: titleColor, fontWeight: 700, fontSize: fontSize(theme.hero_title_size) || (data.title_size ? `${data.title_size}px` : undefined), ...textStyleExtras(theme, 'hero_title'), ...titleGradient }} className="text-5xl sm:text-6xl lg:text-7xl leading-[1.05] tracking-tight mb-8">
              {data.title}
            </h1>
            <p style={{ ...bodyStyle, color: subtitleColor, fontSize: fontSize(theme.hero_subtitle_size) || (data.subtitle_size ? `${data.subtitle_size}px` : undefined), ...textStyleExtras(theme, 'hero_subtitle') }} className="text-lg sm:text-xl mb-4 leading-relaxed">
              {data.subtitle}
            </p>
            {data.description && (
              <p style={{ ...bodyStyle, color: descriptionColor, fontSize: fontSize(theme.hero_text_size) || (data.description_size ? `${data.description_size}px` : undefined), ...textStyleExtras(theme, 'hero_text') }} className="text-lg sm:text-xl leading-relaxed">
                {data.description}
              </p>
            )}
          </div>

          {/* IMAGEN */}
          <div className="relative lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:self-center">
            {data.cover_image ? (
              <img
                src={data.cover_image}
                alt={data.title}
                className={`w-full ${ts.cardRadius} object-cover shadow-[0_8px_30px_rgba(0,0,0,0.08)]`}
                style={{ maxHeight: '520px', objectPosition: data.cover_position || '50% 50%' }}
              />
            ) : (
              <div
                className={`w-full ${ts.cardRadius} aspect-square flex items-center justify-center`}
                style={{ backgroundColor: hasBgImage ? 'rgba(255,255,255,0.06)' : withAlphaHex(theme.primary_color, '08') }}
              >
                <Sparkles className="h-24 w-24" style={{ color: hasBgImage ? 'rgba(255,255,255,0.2)' : withAlphaHex(theme.primary_color, '20') }} />
              </div>
            )}
          </div>

          {/* BOTONES */}
          <div className="flex flex-col sm:flex-row gap-4 lg:col-start-1 lg:row-start-2 lg:self-start">
            {data.primary_button_text && (
              <a
                href={safeHref(data.primary_button_url, '#contacto')}
                onClick={handleSmoothScroll}
                className={`inline-flex items-center justify-center px-8 py-4 ${theme.button_border_radius} font-medium text-lg transition-all duration-200 hover:shadow-xl hover:scale-[1.02] active:scale-[0.98]`}
                style={{ backgroundColor: theme.hero_primary_bg || theme.button_color, color: theme.hero_primary_color || '#ffffff', fontSize: fontSize(theme.hero_primary_size), ...textStyleExtras(theme, 'hero_primary') }}
              >
                {data.primary_button_text}
              </a>
            )}
            {data.secondary_button_text && (
              <a
                href={safeHref(data.secondary_button_url, '#nosotros')}
                onClick={handleSmoothScroll}
                className={`inline-flex items-center justify-center px-8 py-4 ${theme.button_border_radius} font-medium text-lg transition-all duration-200 border-2 ${hasBgImage ? 'border-white/25 text-white hover:border-white/50 hover:bg-white/[0.05]' : ''}`}
                style={{
                  backgroundColor: theme.hero_secondary_bg || undefined,
                  borderColor: !hasBgImage ? withAlphaHex(theme.primary_color, '40') : undefined,
                  color: theme.hero_secondary_color || (!hasBgImage ? theme.primary_color : undefined),
                  fontSize: fontSize(theme.hero_secondary_size),
                  ...textStyleExtras(theme, 'hero_secondary'),
                }}
              >
                {data.secondary_button_text}
              </a>
            )}
          </div>

        </div>
      </div>
    </section>
  );
}