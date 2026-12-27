import { useState, useEffect } from 'react';
import type { LandingSections, LandingTheme } from '../types';
import type { TEMPLATE_STYLES } from '../config';
import { fontSize } from '../lib/font-size';
import { textStyleExtras } from '../lib/text-style';
import { sanitizeCssClassList } from '../lib/custom-code';
import { sectionBgStyle, classPatternLayerStyle } from '../lib/section-bg';

type TemplateStyles = typeof TEMPLATE_STYLES['creative'];

interface AboutTextSectionProps {
  aboutText: LandingSections['about_text'];
  theme: LandingTheme;
  ts: TemplateStyles;
  headingStyle: React.CSSProperties;
  bodyStyle: React.CSSProperties;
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

export function AboutTextSection({ aboutText, theme, ts, headingStyle, bodyStyle }: AboutTextSectionProps) {
  const isMobile = useIsMobile();
  const customClass = sanitizeCssClassList(aboutText.custom_class);
  const alignment = isMobile ? 'center' : (aboutText.alignment || 'left');
  const hasImage = !!aboutText.image_url;
  const imageOnRight = aboutText.image_position === 'right';
  const aboutTextBgColor = theme.about_text_bg_color || theme.bg_color;
  const sectionStyle = customClass
    ? (classPatternLayerStyle(theme, 'about_text_bg', aboutTextBgColor, !!aboutText.background_image, customClass) ?? {})
    : sectionBgStyle(theme, 'about_text_bg', aboutTextBgColor, !!aboutText.background_image);
  const sectionClass = `${customClass ? `${customClass} ` : ''}relative`;

  const textBlock = (
    <div style={{ textAlign: alignment }}>
      {aboutText.title && (
        <h2 style={{ ...headingStyle, fontWeight: 700, textAlign: alignment, color: theme.about_text_title_color || undefined, fontSize: fontSize(theme.about_text_title_size), ...textStyleExtras(theme, 'about_text_title') }} className="text-4xl sm:text-5xl tracking-tight mb-8">
          {aboutText.title}
        </h2>
      )}
      {aboutText.subtitle && (
        <p style={{ ...bodyStyle, textAlign: alignment, color: theme.about_text_subtitle_color || undefined, fontSize: fontSize(theme.about_text_subtitle_size), ...textStyleExtras(theme, 'about_text_subtitle') }}
          className="text-lg sm:text-xl leading-relaxed mb-6">
          {aboutText.subtitle}
        </p>
      )}
      {aboutText.text && (
        <p style={{ ...bodyStyle, color: theme.about_text_text_color || '#666666', textAlign: alignment, fontSize: fontSize(theme.about_text_text_size), ...textStyleExtras(theme, 'about_text_text') }}
          className="text-base sm:text-lg leading-relaxed whitespace-pre-line">
          {aboutText.text}
        </p>
      )}
    </div>
  );

  if (!hasImage) {
    return (
      <section className={`${sectionClass} py-8 px-6 sm:px-12 lg:px-24`} style={sectionStyle}>
        <div className="max-w-4xl mx-auto">
          {textBlock}
        </div>
      </section>
    );
  }

  return (
    <section className={`${sectionClass} py-8 px-4 sm:px-8 lg:px-12`} style={sectionStyle}>
      <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-16 items-center">
        <div className={imageOnRight && !isMobile ? 'md:order-2' : undefined}>
          <div className={`${ts.cardRadius} overflow-hidden ${ts.cardShadow}`}>
            <img src={aboutText.image_url!} alt={aboutText.title} className="w-full h-80 sm:h-96 object-cover" />
          </div>
        </div>
        <div className={imageOnRight && !isMobile ? 'md:order-1' : undefined}>
          {textBlock}
        </div>
      </div>
    </section>
  );
}
