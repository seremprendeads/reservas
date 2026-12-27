import type { LandingSections, LandingTheme } from '../types';
import type { GalleryImage } from '../lib/landing-utils';
import type { TEMPLATE_STYLES } from '../config';
import { fontSize } from '../lib/font-size';
import { textStyleExtras } from '../lib/text-style';
import { sanitizeCssClassList } from '../lib/custom-code';
import { sectionBgStyle, classPatternLayerStyle } from '../lib/section-bg';
import { withAlphaHex } from '../../../lib/color';

type TemplateStyles = typeof TEMPLATE_STYLES['creative'];

interface GallerySectionProps {
  gallery: LandingSections['gallery'];
  galleryImages: GalleryImage[];
  theme: LandingTheme;
  ts: TemplateStyles;
  headingStyle: React.CSSProperties;
  bodyStyle: React.CSSProperties;
  onImageClick: (index: number) => void;
}

export function GallerySection({ gallery, galleryImages, theme, ts, headingStyle, bodyStyle, onImageClick }: GallerySectionProps) {
  const customClass = sanitizeCssClassList(gallery.custom_class);
  return (
    <section className={`${customClass ? `${customClass} ` : ''}${ts.sectionSpacing} px-5 sm:px-8 lg:px-12`} style={customClass ? classPatternLayerStyle(theme, 'gallery_bg', theme.gallery_bg_color, !!gallery.background_image, customClass) : sectionBgStyle(theme, 'gallery_bg', theme.gallery_bg_color, !!gallery.background_image)}>
      <div className="max-w-6xl mx-auto">
        <h2 style={{ ...headingStyle, fontWeight: 700, color: theme.gallery_title_color || undefined, fontSize: fontSize(theme.gallery_title_size), ...textStyleExtras(theme, 'gallery_title') }} className={`text-4xl sm:text-5xl tracking-tight text-center ${gallery.subtitle ? 'mb-4' : 'mb-16'}`}>
          {gallery.title || 'Galeria'}
        </h2>
        {gallery.subtitle && (
          <p style={{ ...bodyStyle, color: theme.gallery_subtitle_color || undefined, fontSize: fontSize(theme.gallery_subtitle_size), ...textStyleExtras(theme, 'gallery_subtitle') }} className="text-lg text-center mb-16">
            {gallery.subtitle}
          </p>
        )}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-5">
          {galleryImages.map((img, i) => (
            <button key={i} onClick={() => onImageClick(i)}
              className={`${ts.cardRadius} overflow-hidden aspect-square group cursor-pointer relative bg-black/[0.02]`}>
              <img src={img.url} alt=""
                className="w-full h-full object-cover transition-all duration-300 group-hover:scale-[1.03]" />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-all duration-200" />
              {(img.title || img.description) && (
                <div className="absolute inset-x-0 bottom-0 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out"
                  style={{ backgroundColor: withAlphaHex(gallery.overlay_color || theme.text_color, 'dd') }}>
                  <div className="p-4 text-center sm:text-left">
                    {img.title && (
                      <p style={{ ...headingStyle, color: theme.gallery_title_color || '#ffffff', fontWeight: 500, fontSize: fontSize(theme.gallery_title_size), ...textStyleExtras(theme, 'gallery_title') }} className="text-sm leading-tight">
                        {img.title}
                      </p>
                    )}
                    {img.description && (
                      <p style={{ ...bodyStyle, color: theme.gallery_text_color || 'rgba(255,255,255,0.7)', fontWeight: 500, fontSize: fontSize(theme.gallery_text_size), ...textStyleExtras(theme, 'gallery_text') }} className="text-sm leading-snug mt-1">
                        {img.description}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
