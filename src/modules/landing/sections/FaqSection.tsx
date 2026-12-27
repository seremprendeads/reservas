import { ChevronRight } from 'lucide-react';
import type { LandingSections, LandingTheme } from '../types';
import type { TEMPLATE_STYLES } from '../config';
import { fontSize } from '../lib/font-size';
import { textStyleExtras } from '../lib/text-style';
import { sanitizeCssClassList } from '../lib/custom-code';
import { sectionBgStyle, classPatternLayerStyle } from '../lib/section-bg';
import { withAlphaHex } from '../../../lib/color';

type TemplateStyles = typeof TEMPLATE_STYLES['creative'];

interface FaqSectionProps {
  faq: LandingSections['faq'];
  theme: LandingTheme;
  ts: TemplateStyles;
  headingStyle: React.CSSProperties;
  bodyStyle: React.CSSProperties;
}

export function FaqSection({ faq, theme, ts, headingStyle, bodyStyle }: FaqSectionProps) {
  const customClass = sanitizeCssClassList(faq.custom_class);
  return (
    <section id="faq" className={`${customClass ? `${customClass} ` : ''}${ts.sectionSpacing} px-5 sm:px-8 lg:px-12`} style={customClass ? classPatternLayerStyle(theme, 'faq_bg', theme.faq_bg_color, !!faq.background_image, customClass) : sectionBgStyle(theme, 'faq_bg', theme.faq_bg_color, !!faq.background_image)}>
      <div className="max-w-3xl mx-auto">
        <h2 style={{ ...headingStyle, fontWeight: 700, color: theme.faq_title_color || undefined, fontSize: fontSize(theme.faq_title_size), ...textStyleExtras(theme, 'faq_title') }} className={`text-4xl sm:text-5xl tracking-tight text-center ${faq.subtitle ? 'mb-4' : 'mb-16'}`}>
          {faq.title || 'Preguntas frecuentes'}
        </h2>
        {faq.subtitle && (
          <p style={{ ...bodyStyle, color: theme.faq_subtitle_color || undefined, fontSize: fontSize(theme.faq_subtitle_size), ...textStyleExtras(theme, 'faq_subtitle') }} className="text-lg text-center mb-16">
            {faq.subtitle}
          </p>
        )}
        <div className="space-y-3">
          {faq.items.map((item, i) => (
            <details key={i} className={`group ${ts.cardRadius} ${ts.cardShadow} overflow-hidden`}
              style={{ backgroundColor: theme.faq_item_bg_color, border: `1px solid ${withAlphaHex(theme.text_color, '06')}` }}>
              <summary style={{ ...headingStyle, color: theme.faq_question_color || theme.faq_title_color || theme.text_color, fontWeight: 500, fontSize: fontSize(theme.faq_question_size) ?? fontSize(theme.faq_title_size), ...textStyleExtras(theme, 'faq_question', 'faq_title') }}
                className="flex items-center justify-center sm:justify-between p-6 cursor-pointer list-none select-none text-center sm:text-left gap-3 transition-colors hover:bg-black/[0.01]">
                {item.question}
                <ChevronRight className="h-5 w-5 shrink-ml-2 transition-transform duration-200 group-open:rotate-90"
                  style={{ color: '#a1a1aa' }} />
              </summary>
              <div style={{ ...bodyStyle, color: theme.faq_text_color || '#666666', fontSize: fontSize(theme.faq_text_size), ...textStyleExtras(theme, 'faq_text') }} className="px-6 pb-6 text-sm leading-relaxed text-center sm:text-left">
                {item.answer}
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
