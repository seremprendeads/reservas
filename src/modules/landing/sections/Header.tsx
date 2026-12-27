import { Menu, X } from 'lucide-react';
import type { LandingSections, LandingPage as LandingPageType, LandingTheme } from '../types';
import { fontSize } from '../lib/font-size';
import { textStyleExtras } from '../lib/text-style';
import { safeHref } from '../lib/url-safety';
import { autoHeaderTextColor, headerScrolledBackground, headerTopTextColor } from '../lib/header-colors';
import { sanitizeCssClassList } from '../lib/custom-code';
import { withAlphaHex } from '../../../lib/color';
import { backgroundGradient } from '../lib/section-bg';

type TemplateStyles = { headerStyle: string; buttonRadius: string };

interface HeaderProps {
  s: LandingSections;
  theme: LandingTheme;
  ts: TemplateStyles;
  scrolled: boolean;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (v: boolean) => void;
  handleSmoothScroll: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  headingStyle: React.CSSProperties;
  bodyStyle: React.CSSProperties;
  landing: LandingPageType;
  isPreview?: boolean;
}

export function Header({ s, theme, ts, scrolled, mobileMenuOpen, setMobileMenuOpen, handleSmoothScroll, headingStyle, bodyStyle, landing, isPreview }: HeaderProps) {
  const customClass = sanitizeCssClassList(s.header.custom_class);
  const scrolledHeaderBg = headerScrolledBackground(theme, ts.headerStyle);
  const headerGradient = !scrolled
    ? backgroundGradient(theme, 'header_bg', theme.header_bg_color || theme.bg_color)
    : undefined;
  const useTopGradient = !scrolled && !theme.header_bg_color && !headerGradient && ts.headerStyle === 'gradient';
  const topBackgroundColor = theme.header_bg_color
    || (!scrolled && ts.headerStyle === 'solid' ? theme.bg_color : 'transparent');

  const baseHeaderTextColor = headerTopTextColor(theme, ts.headerStyle);
  const scrolledTextColor = theme.header_scrolled_text_color
    || autoHeaderTextColor(theme, scrolledHeaderBg);

  const baseTextColor = theme.header_text_color || baseHeaderTextColor;
  const menuTextColor = scrolled ? scrolledTextColor : baseTextColor;
  const menuTitleColor = scrolled
    ? (theme.header_scrolled_title_color || menuTextColor)
    : (theme.header_title_color || menuTextColor);
  const menuSubtitleColor = scrolled
    ? (theme.header_scrolled_subtitle_color || menuTextColor)
    : (theme.header_subtitle_color || menuTextColor);
  const hasCustomText = scrolled ? !!theme.header_scrolled_text_color : !!theme.header_text_color;
  const hasCustomSubtitle = scrolled ? !!theme.header_scrolled_subtitle_color : !!theme.header_subtitle_color;

  const menuTitleSize = scrolled
    ? (fontSize(theme.header_scrolled_title_size) ?? fontSize(theme.header_title_size))
    : fontSize(theme.header_title_size);
  const menuSubtitleSize = scrolled
    ? (fontSize(theme.header_scrolled_subtitle_size) ?? fontSize(theme.header_subtitle_size))
    : fontSize(theme.header_subtitle_size);
  const menuTextSize = scrolled
    ? (fontSize(theme.header_scrolled_text_size) ?? fontSize(theme.header_text_size))
    : fontSize(theme.header_text_size);

  const menuTitleExtras = scrolled
    ? textStyleExtras(theme, 'header_scrolled_title', 'header_title')
    : textStyleExtras(theme, 'header_title');
  const menuSubtitleExtras = scrolled
    ? textStyleExtras(theme, 'header_scrolled_subtitle', 'header_subtitle')
    : textStyleExtras(theme, 'header_subtitle');
  const menuTextExtras = scrolled
    ? textStyleExtras(theme, 'header_scrolled_text', 'header_text')
    : textStyleExtras(theme, 'header_text');

  const isTransparent = ts.headerStyle === 'transparent' && !scrolled && !theme.header_bg_color && !headerGradient;

  const mobileMenuBg = theme.header_bg_scrolled_color
    || (ts.headerStyle === 'gradient' ? theme.primary_color : 'rgba(255,255,255,0.96)');
  const mobileTextColor = scrolled
    ? menuTextColor
    : (theme.header_scrolled_text_color || autoHeaderTextColor(theme, mobileMenuBg));

  const navLogoUrl = landing.logo_url || s.header.logo_image_url;

  return (
    <header className={`${customClass ? `${customClass} ` : ''}${isPreview ? 'absolute' : 'fixed'} top-0 left-0 right-0 z-50 transition-all duration-200 ${scrolled ? 'shadow-[0_1px_20px_rgba(0,0,0,0.06)]' : ''} ${scrolled ? 'backdrop-blur-xl' : ''}`}
      style={{
        backgroundColor: customClass ? undefined : (scrolled ? scrolledHeaderBg : (headerGradient ? 'transparent' : topBackgroundColor)),
        backgroundImage: customClass
          ? undefined
          : (headerGradient
            ?? (useTopGradient
              ? `linear-gradient(135deg, ${theme.primary_color}, ${theme.secondary_color})`
              : 'none')),
        color: menuTextColor,
      }}>
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
        <div className="flex items-center justify-between min-h-16 sm:min-h-[72px] py-1.5">
          {/* Logo */}
          <a href="#inicio" onClick={handleSmoothScroll} className="flex items-center gap-3 min-w-0">
            {navLogoUrl ? (
              <img
                src={navLogoUrl}
                alt=""
                style={{ '--logo-scale': (s.header.logo_size || 100) / 100 } as React.CSSProperties}
                className={
                  s.header.logo_shape === 'square'
                            ? 'h-[calc(2.5rem*var(--logo-scale,1))] sm:h-[calc(3.5rem*var(--logo-scale,1))] w-auto max-w-[220px] rounded-2xl object-contain'
                    : 'h-[calc(2.25rem*var(--logo-scale,1))] w-[calc(2.25rem*var(--logo-scale,1))] sm:h-[calc(2.5rem*var(--logo-scale,1))] sm:w-[calc(2.5rem*var(--logo-scale,1))] rounded-full object-cover'
                }
              />
            ) : (
              <span style={{ ...headingStyle, color: menuTitleColor, fontSize: menuTitleSize, fontWeight: 500, ...menuTitleExtras }} className="text-lg tracking-tight">
                {landing.slug}
              </span>
            )}
            {(s.header.logo_title || s.header.logo_description) && (
              <div className="min-w-0">
                {s.header.logo_title && (
                  <p style={{ ...headingStyle, color: menuTitleColor, fontSize: menuTitleSize, ...menuTitleExtras }} className="text-sm leading-tight truncate">{s.header.logo_title}</p>
                )}
                {s.header.logo_description && (
                  <p style={{ ...bodyStyle, color: menuSubtitleColor, fontSize: menuSubtitleSize, ...menuSubtitleExtras }} className={`text-xs leading-tight truncate ${hasCustomSubtitle ? '' : 'opacity-50'}`}>{s.header.logo_description}</p>
                )}
              </div>
            )}
          </a>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-1">
            {(s.header.menu_items || []).map((item, i) => (
              <a key={i} href={safeHref(item.href, '#inicio')} onClick={handleSmoothScroll}
                style={{ ...bodyStyle, color: menuTextColor, fontSize: menuTextSize, ...menuTextExtras }}
                className={`px-4 py-2 text-sm font-medium ${hasCustomText ? '' : 'opacity-60'} hover:opacity-100 transition-all duration-150 rounded-lg hover:bg-black/[0.03]`}>
                {item.label}
              </a>
            ))}
            {s.header.cta_text && (
              <a href="#contacto" onClick={handleSmoothScroll}
                className={`ml-4 inline-flex items-center px-6 py-2.5 ${theme.button_border_radius} text-sm font-semibold transition-all duration-200 hover:shadow-lg active:scale-[0.98]`}
                style={{
                  backgroundColor: theme.header_cta_bg || (isTransparent || ts.headerStyle === 'gradient' ? 'rgba(255,255,255,0.15)' : theme.button_color),
                  color: theme.header_cta_color || '#ffffff',
                  fontSize: fontSize(theme.header_cta_size),
                  ...textStyleExtras(theme, 'header_cta'),
                }}>
                {s.header.cta_text}
              </a>
            )}
          </nav>

          {/* Mobile hamburger */}
          <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 rounded-lg transition-colors"
            style={{ color: menuTextColor }}>
            {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t backdrop-blur-xl"
          style={{
            backgroundColor: mobileMenuBg,
            borderColor: withAlphaHex(mobileTextColor, '0a'),
          }}>
          <div className="px-5 py-5 space-y-1">
            {(s.header.menu_items || []).map((item, i) => (
              <a key={i} href={safeHref(item.href, '#inicio')} onClick={handleSmoothScroll}
                style={{ color: mobileTextColor, ...bodyStyle, fontSize: menuTextSize, ...menuTextExtras }}
                className="block px-4 py-3 text-sm font-medium rounded-xl hover:bg-black/[0.03] transition-colors">
                {item.label}
              </a>
            ))}
            {s.header.cta_text && (
              <a href="#contacto" onClick={handleSmoothScroll}
                className={`block text-center mt-3 px-5 py-3 ${theme.button_border_radius} text-sm font-semibold text-white transition-all`}
                style={{
                  backgroundColor: theme.header_cta_bg || theme.button_color,
                  color: theme.header_cta_color || '#ffffff',
                  fontSize: fontSize(theme.header_cta_size),
                  ...textStyleExtras(theme, 'header_cta'),
                }}>
                {s.header.cta_text}
              </a>
            )}
          </div>
        </div>
      )}
    </header>
  );
}