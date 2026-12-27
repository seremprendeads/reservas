import { Star } from 'lucide-react';
import type { LandingSections, LandingTheme } from '../types';
import type { TEMPLATE_STYLES } from '../config';
import { fontSize } from '../lib/font-size';
import { textStyleExtras } from '../lib/text-style';
import { sanitizeCssClassList } from '../lib/custom-code';
import { sectionBgStyle, classPatternLayerStyle } from '../lib/section-bg';
import { withAlphaHex } from '../../../lib/color';

type TemplateStyles = typeof TEMPLATE_STYLES['creative'];

interface TestimonialsSectionProps {
  testimonials: LandingSections['testimonials'];
  theme: LandingTheme;
  ts: TemplateStyles;
  headingStyle: React.CSSProperties;
  bodyStyle: React.CSSProperties;
}

export function TestimonialsSection({ testimonials, theme, ts, headingStyle, bodyStyle }: TestimonialsSectionProps) {
  const customClass = sanitizeCssClassList(testimonials.custom_class);
  return (
    <section className={`${customClass ? `${customClass} ` : ''}${ts.sectionSpacing} px-5 sm:px-8 lg:px-12`} style={customClass ? classPatternLayerStyle(theme, 'testimonials_bg', theme.testimonials_bg_color, !!testimonials.background_image, customClass) : sectionBgStyle(theme, 'testimonials_bg', theme.testimonials_bg_color, !!testimonials.background_image)}>
      <div className="max-w-6xl mx-auto">
        <h2 style={{ ...headingStyle, fontWeight: 700, color: theme.testimonials_title_color || undefined, fontSize: fontSize(theme.testimonials_title_size), ...textStyleExtras(theme, 'testimonials_title') }} className={`text-4xl sm:text-5xl tracking-tight text-center ${testimonials.subtitle ? 'mb-4' : 'mb-16'}`}>
          {testimonials.title || 'Testimonios'}
        </h2>
        {testimonials.subtitle && (
          <p style={{ ...bodyStyle, color: theme.testimonials_subtitle_color || undefined, fontSize: fontSize(theme.testimonials_subtitle_size), ...textStyleExtras(theme, 'testimonials_subtitle') }} className="text-lg text-center mb-16">
            {testimonials.subtitle}
          </p>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {testimonials.items.map((t, i) => (
            <div key={i} className={`${ts.cardRadius} ${ts.cardShadow} p-8 text-center sm:text-left`}
              style={{ backgroundColor: theme.testimonials_card_bg_color, border: `1px solid ${withAlphaHex(theme.text_color, '06')}` }}>
              <div className="flex gap-0.5 mb-5 justify-center sm:justify-start">
                {Array.from({ length: 5 }).map((_, j) => {
                  const active = j < t.rating;
                  const starColor = active
                    ? (theme.testimonials_star_color || '#f59e0b')
                    : (theme.testimonials_star_empty_color || '#e5e7eb');
                  return (
                    <Star key={j} className="h-4 w-4" style={{ color: starColor, fill: active ? starColor : 'none' }} />
                  );
                })}
              </div>
              <p style={{ ...bodyStyle, color: theme.testimonials_text_color || '#666666', fontSize: fontSize(theme.testimonials_text_size), ...textStyleExtras(theme, 'testimonials_text') }} className="text-sm leading-relaxed mb-6">
                &ldquo;{t.text}&rdquo;
              </p>
              <div className="flex items-center justify-center sm:justify-start gap-3">
                {t.image_url ? (
                  <img
                    src={t.image_url}
                    alt={t.name}
                    className="w-9 h-9 rounded-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full flex items-center justify-center font-medium text-sm"
                    style={{
                      background: theme.testimonials_avatar_bg_color
                        || `linear-gradient(135deg, ${theme.testimonials_avatar_gradient_from || theme.primary_color}, ${theme.testimonials_avatar_gradient_to || theme.secondary_color})`,
                      color: theme.testimonials_avatar_text_color || '#ffffff',
                    }}>
                    {t.name.charAt(0).toUpperCase()}
                  </div>
                )}
                <span style={{ ...bodyStyle, color: theme.testimonials_text_color || theme.text_color, fontWeight: 500, fontSize: fontSize(theme.testimonials_text_size), ...textStyleExtras(theme, 'testimonials_text') }} className="text-sm">{t.name}</span>
              </div>
            </div>
          ))}
        </div>
        {testimonials.google_review_url && (
          <div className="text-center mt-12">
            <a href={testimonials.google_review_url} target="_blank" rel="noopener noreferrer"
              className={`inline-flex items-center gap-2 px-6 py-3 ${theme.button_border_radius} font-medium text-sm transition-all duration-200 border-2 hover:shadow-lg`}
              style={{ borderColor: withAlphaHex(theme.primary_color, '40'), color: theme.primary_color }}>
              Dejanos tu reseña en Google
            </a>
          </div>
        )}
      </div>
    </section>
  );
}
