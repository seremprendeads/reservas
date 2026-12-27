import { useState, useEffect } from 'react';
import type { LandingSections, LandingTheme } from '../types';
import type { TEMPLATE_STYLES } from '../config';
import { fontSize } from '../lib/font-size';
import { textStyleExtras } from '../lib/text-style';
import { sanitizeCssClassList } from '../lib/custom-code';
import { sectionBgStyle, classPatternLayerStyle } from '../lib/section-bg';
import { withAlphaHex } from '../../../lib/color';

type TemplateStyles = typeof TEMPLATE_STYLES['creative'];

interface AboutSectionProps {
  about: LandingSections['about'];
  theme: LandingTheme;
  ts: TemplateStyles;
  headingStyle: React.CSSProperties;
  bodyStyle: React.CSSProperties;
  showTopBorder?: boolean;
}

function useIsMobile() {
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    setMobile(mq.matches);
    const handler = (e: MediaQueryListEvent) => setMobile(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);
  return mobile;
}

export function AboutSection({ about, theme, ts, headingStyle, bodyStyle, showTopBorder = true }: AboutSectionProps) {
  const isMobile = useIsMobile();
  const customClass = sanitizeCssClassList(about.custom_class);
  const textAlign = isMobile ? 'center' : (about.alignment || 'left');
  const imageOnRight = about.image_position === 'right';

  return (
    <section id="nosotros" className={`${customClass ? `${customClass} ` : ''}${ts.sectionSpacing} px-5 sm:px-8 lg:px-12`} style={{ ...(customClass ? (classPatternLayerStyle(theme, 'about_bg', theme.about_bg_color, !!about.background_image, customClass) ?? {}) : sectionBgStyle(theme, 'about_bg', theme.about_bg_color, !!about.background_image)), ...(showTopBorder ? { borderTop: `1px solid ${withAlphaHex(theme.text_color, '08')}` } : {}) }}>
      <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-16 items-center">
        {about.image_url && (
          <div className={`${ts.cardRadius} overflow-hidden ${ts.cardShadow} ${imageOnRight && !isMobile ? 'md:order-2' : ''}`}>
            <img src={about.image_url} alt={about.title} className="w-full h-80 sm:h-96 object-cover" />
          </div>
        )}
        <div className={imageOnRight && !isMobile ? 'md:order-1' : undefined} style={{ textAlign }}>
          <h2 style={{ ...headingStyle, fontWeight: 700, color: theme.about_title_color || undefined, fontSize: fontSize(theme.about_title_size), ...textStyleExtras(theme, 'about_title') }} className="text-4xl sm:text-5xl tracking-tight mb-8">
            {about.title || 'Sobre nosotros'}
          </h2>
          {about.subtitle && (
            <p style={{ ...bodyStyle, color: theme.about_subtitle_color || undefined, fontSize: fontSize(theme.about_subtitle_size), ...textStyleExtras(theme, 'about_subtitle') }} className="text-lg sm:text-xl leading-relaxed mb-6">
              {about.subtitle}
            </p>
          )}
          <p style={{ ...bodyStyle, color: theme.about_text_color || '#666666', fontSize: fontSize(theme.about_text_size), ...textStyleExtras(theme, 'about_text') }} className="text-base sm:text-lg leading-relaxed whitespace-pre-line">
            {about.description}
          </p>
        </div>
      </div>
    </section>
  );
}
