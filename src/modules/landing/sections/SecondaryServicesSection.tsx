import type { LandingSections, LandingTheme } from '../types';
import type { TEMPLATE_STYLES } from '../config';
import { fontSize } from '../lib/font-size';
import { textStyleExtras } from '../lib/text-style';
import { sanitizeCssClassList } from '../lib/custom-code';
import { sectionBgStyle, classPatternLayerStyle } from '../lib/section-bg';
import { withAlphaHex } from '../../../lib/color';

type TemplateStyles = typeof TEMPLATE_STYLES['creative'];

interface SecondaryServicesSectionProps {
  secondaryServices: LandingSections['secondary_services'];
  theme: LandingTheme;
  ts: TemplateStyles;
  headingStyle: React.CSSProperties;
  bodyStyle: React.CSSProperties;
  getIcon: (name: string) => React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
}

export function SecondaryServicesSection({ secondaryServices, theme, ts, headingStyle, bodyStyle, getIcon }: SecondaryServicesSectionProps) {
  const customClass = sanitizeCssClassList(secondaryServices.custom_class);
  return (
    <section className={`${customClass ? `${customClass} ` : ''}relative ${ts.sectionSpacing} px-5 sm:px-8 lg:px-12`} style={customClass ? classPatternLayerStyle(theme, 'secondary_services_bg', theme.secondary_services_bg_color || theme.bg_color, !!secondaryServices.background_image, customClass) : sectionBgStyle(theme, 'secondary_services_bg', theme.secondary_services_bg_color || theme.bg_color, !!secondaryServices.background_image)}>
      <div className="max-w-6xl mx-auto">
        <h2 style={{ ...headingStyle, fontWeight: 700, color: theme.secondary_services_title_color || undefined, fontSize: fontSize(theme.secondary_services_title_size), ...textStyleExtras(theme, 'secondary_services_title') }} className={`text-4xl sm:text-5xl tracking-tight text-center ${secondaryServices.subtitle ? 'mb-4' : 'mb-16'}`}>
          {secondaryServices.title || 'Servicios'}
        </h2>
        {secondaryServices.subtitle && (
          <p style={{ ...bodyStyle, color: theme.secondary_services_subtitle_color || undefined, fontSize: fontSize(theme.secondary_services_subtitle_size), ...textStyleExtras(theme, 'secondary_services_subtitle') }} className="text-lg text-center mb-16">
            {secondaryServices.subtitle}
          </p>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {secondaryServices.items.map((service, i) => {
            const Icon = getIcon(service.icon);
            return (
              <div key={i} className={`${ts.cardRadius} ${ts.cardShadow} p-8 text-center transition-all duration-200 hover:shadow-[0_8px_30px_rgba(0,0,0,0.08)] hover:-translate-y-0.5`}
                style={{ backgroundColor: theme.secondary_services_card_bg_color, border: `1px solid ${withAlphaHex(theme.text_color, '06')}` }}>
                {service.image_url ? (
                  <div className="w-40 h-40 mx-auto mb-5 overflow-hidden rounded-full">
                    <img src={service.image_url} alt={service.title} className="w-full h-full object-cover" />
                  </div>
                ) : (
                  <div className="inline-flex items-center justify-center w-12 h-12 mb-5">
                    <Icon className="h-6 w-6" style={{ color: theme.service_icon_color }} />
                  </div>
                )}
              <h3 style={{ ...headingStyle, fontWeight: 500, color: theme.secondary_services_title_color || undefined, fontSize: fontSize(theme.secondary_services_title_size), ...textStyleExtras(theme, 'secondary_services_title') }} className="text-lg mb-3">{service.title}</h3>
              <p style={{ ...bodyStyle, color: theme.secondary_services_text_color || '#666666', fontSize: fontSize(theme.secondary_services_text_size), ...textStyleExtras(theme, 'secondary_services_text') }} className="text-sm leading-relaxed">{service.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
