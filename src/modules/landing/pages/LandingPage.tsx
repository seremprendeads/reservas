import { useEffect, useState, useCallback } from 'react';
import {
  MapPin, Phone, Mail,
  Instagram, Facebook, ExternalLink, Loader2,
  Star, Wrench, Palette, Zap, Shield, Clock, Heart, Award,
  CheckCircle, Globe, Users, TrendingUp, Target, Smile, Coffee,
  BookOpen, Camera, Music, Scissors, Dumbbell, Leaf, Sun, Moon,
  Droplets, Flame, Sparkles, Crown, Gem, Diamond, Triangle,
  Circle, Square, Hexagon, Pentagon,
} from 'lucide-react';
import type {
  LandingPage as LandingPageType,
  LandingPopupPromotion,
} from '../types';
import { supabase } from '../../../lib/supabase';
import { getBusinessId, isLoggedIn } from '../../../lib/admin-session';
import { DEFAULT_THEME } from '../config';
import { normalizeImages, injectScriptsFromHtml } from '../lib/landing-utils';
import { buildScopedCustomCss, sanitizeCssClassList, sanitizeStylesheetUrl } from '../lib/custom-code';
import { fontSize } from '../lib/font-size';
import { textStyleExtras } from '../lib/text-style';
import { useLandingData } from '../hooks/useLandingData';
import { HeroSection } from '../sections/HeroSection';
import { AboutSection } from '../sections/AboutSection';
import { AboutTextSection } from '../sections/AboutTextSection';
import { MainServiceSection } from '../sections/MainServiceSection';
import { SecondaryServicesSection } from '../sections/SecondaryServicesSection';
import { WhyChooseUsSection } from '../sections/WhyChooseUsSection';
import { PlansSection } from '../sections/PlansSection';
import { GallerySection } from '../sections/GallerySection';
import { Lightbox } from '../sections/Lightbox';
import { TestimonialsSection } from '../sections/TestimonialsSection';
import { FaqSection } from '../sections/FaqSection';
import { CtaSection } from '../sections/CtaSection';
import { MapSection } from '../sections/MapSection';
import { FooterSection } from '../sections/FooterSection';
import { FloatingWhatsApp } from '../components/FloatingWhatsApp';
import { MaintenancePage } from '../components/MaintenancePage';
import { MarketingPopup } from '../sections/MarketingPopup';
import { ShopInviteSection } from '../sections/ShopInviteSection';
import { ParallaxImage } from '../components/ParallaxImage';
import { Header } from '../sections/Header';
import { SectionDivider } from '../components/SectionDivider';
import { backgroundGradient, backgroundGradientSpec, classGradientLayerStyle } from '../lib/section-bg';
import { PATTERN_PRESET_CSS, patternCssVars } from '../lib/patterns';
import { useElementHeight } from '../hooks/useElementHeight';

import { useModuleAccess, ModuleBlockedScreen } from '../../subscription';
import { LegalFooterLinks } from '../../../components/legal/LegalFooterLinks';
import { publicPath, usePublicDomain } from '../../../contexts/PublicDomainContext';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Star, Wrench, Palette, Zap, Shield, Clock, Heart, Award, CheckCircle,
  Globe, Phone, Mail, MapPin, Users, TrendingUp, Target, Smile, Coffee,
  BookOpen, Camera, Music, Scissors, Dumbbell, Leaf, Sun, Moon, Droplets,
  Flame, Sparkles, Crown, Gem, Diamond, Triangle, Circle, Square,
  Hexagon, Pentagon, Instagram, Facebook, ExternalLink,
};

function getIcon(name: string) {
  return ICON_MAP[name] || Star;
}

export function LandingPage({ initialData, isPreview, slug }: { initialData?: LandingPageType; isPreview?: boolean; slug?: string } = {}) {
  const { landing, loading, notFound, s, theme, seo, ts, hasSection, headingStyle, bodyStyle } = useLandingData({ initialData, slug });
  const { isModuleEnabled } = useModuleAccess();
  const { isCustomDomain } = usePublicDomain();
  // Por defecto las imágenes de fondo usan efecto parallax; cada sección
  // puede desactivarlo desde el constructor.
  const parallaxEnabled = true;
  // Los botones de Planes del sitio web mandan a la página de reservas del
  // negocio cuando su plan incluye reservas + sitio web (los módulos están
  // habilitados). En el resto de los casos siguen abriendo WhatsApp.
  const reservasUrl = landing && isModuleEnabled('reservas') && isModuleEnabled('landing')
    ? publicPath(isCustomDomain, '/reservas', landing.slug)
    : null;
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [popupPromotion, setPopupPromotion] = useState<LandingPopupPromotion | null>(null);
  const [aboutRef, aboutSectionHeight] = useElementHeight<HTMLDivElement>();
  const [footerRef, footerSectionHeight] = useElementHeight<HTMLDivElement>();

  // La promo del popup se configura en "Promociones y ofertas". La tabla de
  // promociones no es pública, así que se pide a la Edge Function.
  useEffect(() => {
    const slug = landing?.slug;
    if (!slug) return;
    let active = true;
    supabase.functions
      .invoke('public-popup-promotion', { body: { business_slug: slug } })
      .then(({ data }) => {
        if (!active) return;
        const promo = (data as { promotion?: LandingPopupPromotion | null } | null)?.promotion ?? null;
        setPopupPromotion(promo);
      })
      .catch(() => {
        if (active) setPopupPromotion(null);
      });
    return () => { active = false; };
  }, [landing?.slug]);

  useEffect(() => {
    if (isPreview) {
      const container = document.querySelector('[data-preview-container]');
      if (!container) return;
      const onScroll = () => setScrolled(container.scrollTop > 20);
      container.addEventListener('scroll', onScroll, { passive: true });
      return () => container.removeEventListener('scroll', onScroll);
    }
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [isPreview]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      const images = landing?.sections?.gallery?.images || [];
      if (e.key === 'ArrowRight') setLightboxIndex(prev => prev !== null ? (prev + 1) % images.length : null);
      if (e.key === 'ArrowLeft') setLightboxIndex(prev => prev !== null ? (prev - 1 + images.length) % images.length : null);
    };
    document.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [lightboxIndex, landing]);

  const handleSmoothScroll = useCallback((e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    const href = e.currentTarget.getAttribute('href');
    if (!href) return;
    let target: Element | null = null;
    try {
      target = document.querySelector(href);
    } catch {
      target = null;
    }
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  useEffect(() => {
    if (!s.seo_marketing) return;
    const g = s.seo_marketing.general || {};
    const soc = s.seo_marketing.social || {};
    const px = s.seo_marketing.pixel_analytics || {};
    const ver = s.seo_marketing.verification || {};
    const head = document.head;
    const metaEls: HTMLMetaElement[] = [];

    const addMeta = (attrs: Record<string, string>) => {
      const el = document.createElement('meta');
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
      head.appendChild(el);
      metaEls.push(el);
    };

    if (g.meta_title) { document.title = g.meta_title; }
    if (g.meta_description) addMeta({ name: 'description', content: g.meta_description });
    if (g.keywords) addMeta({ name: 'keywords', content: g.keywords });
    if (g.robots) addMeta({ name: 'robots', content: g.robots });
    if (g.canonical_url) {
      const link = document.createElement('link');
      link.setAttribute('rel', 'canonical');
      link.setAttribute('href', g.canonical_url);
      head.appendChild(link);
      metaEls.push(link as any);
    }
    if (g.og_title || g.meta_title) addMeta({ property: 'og:title', content: g.og_title || g.meta_title });
    if (g.og_description || g.meta_description) addMeta({ property: 'og:description', content: g.og_description || g.meta_description });
    if (g.og_image) addMeta({ property: 'og:image', content: g.og_image });
    if (g.og_type) addMeta({ property: 'og:type', content: g.og_type });
    if (g.og_locale) addMeta({ property: 'og:locale', content: g.og_locale });
    if (g.og_site_name) addMeta({ property: 'og:site_name', content: g.og_site_name });

    if (soc.twitter_card) addMeta({ name: 'twitter:card', content: soc.twitter_card });
    if (soc.twitter_site) addMeta({ name: 'twitter:site', content: soc.twitter_site });
    if (soc.twitter_creator) addMeta({ name: 'twitter:creator', content: soc.twitter_creator });
    if (soc.twitter_title || g.og_title) addMeta({ name: 'twitter:title', content: soc.twitter_title || g.og_title || g.meta_title });
    if (soc.twitter_description || g.og_description) addMeta({ name: 'twitter:description', content: soc.twitter_description || g.og_description || g.meta_description });
    if (soc.twitter_image || g.og_image) addMeta({ name: 'twitter:image', content: soc.twitter_image || g.og_image || '' });
    if (soc.fb_app_id) addMeta({ property: 'fb:app_id', content: soc.fb_app_id });

    if (ver.google_search_console) addMeta({ name: 'google-site-verification', content: ver.google_search_console });
    if (ver.bing_webmaster) addMeta({ name: 'msvalidate.01', content: ver.bing_webmaster });
    if (ver.yandex_webmaster) addMeta({ name: 'yandex-verification', content: ver.yandex_webmaster });
    if (ver.pinterest_verification) addMeta({ name: 'p:domain_verify', content: ver.pinterest_verification });
    if (ver.facebook_domain_verification) addMeta({ name: 'facebook-domain-verification', content: ver.facebook_domain_verification });

    const scriptEls: HTMLScriptElement[] = [];
    const addScript = (id: string, text: string) => {
      const el = document.createElement('script');
      el.id = id;
      el.innerHTML = text;
      head.appendChild(el);
      scriptEls.push(el);
    };

    // Los IDs de pixel los carga el dueno del negocio como texto libre. Antes
    // se interpolaban crudos dentro de un string JS con comillas simples
    // (ga('create','${px...}','auto')) — alguien podia cerrar la comilla y
    // meter JS propio ahi mismo. JSON.stringify escapa cualquier comilla o
    // backslash, asi que un intento de "romper" el string queda como texto
    // inerte en vez de ejecutarse.
    if (px.google_analytics_id) {
      addScript('ga-script', `(function(i,s,o,g,r,a,m){i['GoogleAnalyticsObject']=r;i[r]=i[r]||function(){(i[r].q=i[r].q||[]).push(arguments)},i[r].l=1*new Date();a=s.createElement(o),m=s.getElementsByTagName(o)[0];a.async=1;a.src=g;m.parentNode.insertBefore(a,m)})(window,document,'script','https://www.google-analytics.com/analytics.js','ga');ga('create',${JSON.stringify(px.google_analytics_id)},'auto');ga('send','pageview');`);
    }
    if (px.google_tag_manager_id) {
      addScript('gtm-script', `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer',${JSON.stringify(px.google_tag_manager_id)});`);
    }
    if (px.facebook_pixel_id) {
      addScript('fb-pixel', `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init',${JSON.stringify(px.facebook_pixel_id)});fbq('track','PageView');`);
    }
    if (px.tiktok_pixel_id) {
      addScript('tt-pixel', `!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.load=function(t){var e=ttq.anonymizeIP||1;ttq.page=ttq.page||{};var n=/^https?:\/\/[^/]+\/.*\/?collection\//.test(t);n?(ttq.load=function(t){var e="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._u=t;var n=document.createElement("script");n.type="text/javascript";n.async=!0;n.src=e+"?sdkid="+t+"&v="+(new Date).getTime();var o=document.getElementsByTagName("script")[0];o.parentNode.insertBefore(n,o);return ttq},ttq.load(${JSON.stringify(px.tiktok_pixel_id)})):ttq._u=t};var tt=window.analytics=window.analytics||[];ttq.load(${JSON.stringify(px.tiktok_pixel_id)});ttq.page();}(window,document,'ttq');`);
    }

    // injectScriptsFromHtml solo extrae y ejecuta <script> reales del HTML
    // pegado, ignorando cualquier otra etiqueta — antes, innerHTML ni
    // siquiera ejecutaba los <script> legitimos, pero si ejecutaba
    // atributos on* de cualquier otra etiqueta (ej: <img onerror=...>).
    const customHeadScripts = px.custom_head_scripts
      ? injectScriptsFromHtml(px.custom_head_scripts, head)
      : [];
    const customBodyScripts = px.custom_body_scripts
      ? injectScriptsFromHtml(px.custom_body_scripts, document.body)
      : [];

    return () => {
      metaEls.forEach(el => el.remove());
      scriptEls.forEach(el => el.remove());
      customHeadScripts.forEach(el => el.remove());
      customBodyScripts.forEach(el => el.remove());
    };
  }, [s.seo_marketing]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: DEFAULT_THEME.bg_color }}>
        <Loader2 className="h-6 w-6 animate-spin" style={{ color: DEFAULT_THEME.primary_color }} />
      </div>
    );
  }

  if (notFound || !landing) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: DEFAULT_THEME.bg_color }}>
        <div className="text-center px-4">
          <h1 style={{ fontFamily: `'${DEFAULT_THEME.font_heading}', sans-serif`, color: DEFAULT_THEME.text_color, fontWeight: 300 }} className="text-3xl mb-2">
            Landing no encontrada
          </h1>
          <p style={{ fontFamily: `'${DEFAULT_THEME.font_body}', sans-serif`, color: '#666666' }}>
            Esta landing page no existe o no esta publicada.
          </p>
        </div>
      </div>
    );
  }

  if (!isPreview && !isModuleEnabled('landing')) {
    return <ModuleBlockedScreen moduleId="landing" />;
  }

  // Página en construcción / mantenimiento: reemplaza todo el sitio público.
  // La vista previa del admin sigue mostrando la landing real (o la pantalla de
  // mantenimiento desde su propia pestaña). El botón "Ver sitio web" agrega
  // ?preview=1 para que el admin pueda abrir la web real en otra pestaña;
  // también se permite si la sesión de admin del negocio está iniciada.
  const previewFromAdmin = typeof window !== 'undefined'
    && new URLSearchParams(window.location.search).get('preview') === '1';
  const bypassMaintenance = !isPreview && (
    previewFromAdmin
    || (isLoggedIn() && getBusinessId() === landing.business_id)
  );
  if (!isPreview && s.maintenance?.enabled && !bypassMaintenance) {
    return (
      <MaintenancePage
        maintenance={s.maintenance}
        theme={theme}
        logoUrl={landing.logo_url || s.header.logo_image_url}
        footer={s.footer}
      />
    );
  }

  const galleryImages = normalizeImages(s.gallery.images || []).slice(0, 6);
  const customCss = buildScopedCustomCss(s.advanced?.custom_css);
  const customCssUrl = sanitizeStylesheetUrl(s.advanced?.custom_css_url);
  const bannerCustomClass = sanitizeCssClassList(s.banner.custom_class);
  const bannerGradient = backgroundGradient(theme, 'banner_bg', s.banner.overlay_color);
  const aboutDividerClass = sanitizeCssClassList(s.about.custom_class);
  const footerDividerClass = sanitizeCssClassList(s.footer.custom_class);
  const heroAboutDividerGradient = theme.divider_hero_about_color || s.about.background_image
    ? undefined
    : backgroundGradientSpec(theme, 'about_bg', theme.about_bg_color);
  const ctaFooterDividerGradient = theme.divider_cta_footer_color || s.footer.background_image
    ? undefined
    : backgroundGradientSpec(theme, 'footer_bg', theme.footer_bg_color);
  const popupCustomClass = sanitizeCssClassList(s.popup?.custom_class);
  const patternVars = patternCssVars(
    s.advanced?.pattern_grid_color,
    s.advanced?.pattern_dots_color,
    s.advanced?.pattern_grid_bg_color,
    s.advanced?.pattern_dots_bg_color,
  );

  return (
    <div data-landing-root className="min-h-screen" style={{ backgroundColor: theme.bg_color, color: theme.text_color, ...bodyStyle, ...patternVars }}>
      {customCssUrl && <link rel="stylesheet" href={customCssUrl} />}
      {customCss && <style data-landing-custom-css>{customCss}</style>}
      <style data-landing-pattern-css>{PATTERN_PRESET_CSS}</style>
      {seo.title && <title>{seo.title}</title>}
      {seo.description && <meta name="description" content={seo.description} />}
      {seo.og_image && <meta property="og:image" content={seo.og_image} />}

      {/* ─── HEADER + HERO ─── */}
      {isPreview && hasSection('header') && hasSection('hero') ? (
        <div className="relative">
          <Header
            s={s}
            theme={theme}
            ts={ts}
            scrolled={scrolled}
            mobileMenuOpen={mobileMenuOpen}
            setMobileMenuOpen={setMobileMenuOpen}
            handleSmoothScroll={handleSmoothScroll}
            headingStyle={headingStyle}
            bodyStyle={bodyStyle}
            landing={landing}
            isPreview={isPreview}
          />
          {/* ─── HERO ─── */}
          <HeroSection
            s={s}
            theme={theme}
            ts={ts}
            landingLogoUrl={landing.logo_url}
            headingStyle={headingStyle}
            bodyStyle={bodyStyle}
            handleSmoothScroll={handleSmoothScroll}
            parallax={(s.hero.background_fixed ?? parallaxEnabled)}
          />
        </div>
      ) : (
        <>
          {/* ─── HEADER ─── */}
          {hasSection('header') && (
            <Header
              s={s}
              theme={theme}
              ts={ts}
              scrolled={scrolled}
              mobileMenuOpen={mobileMenuOpen}
              setMobileMenuOpen={setMobileMenuOpen}
              handleSmoothScroll={handleSmoothScroll}
              headingStyle={headingStyle}
              bodyStyle={bodyStyle}
              landing={landing}
              isPreview={isPreview}
            />
          )}

          {/* ─── HERO ─── */}
          {hasSection('hero') && (
            <HeroSection
              s={s}
              theme={theme}
              ts={ts}
              landingLogoUrl={landing.logo_url}
              headingStyle={headingStyle}
              bodyStyle={bodyStyle}
              handleSmoothScroll={handleSmoothScroll}
              parallax={(s.hero.background_fixed ?? parallaxEnabled)}
            />
          )}
        </>
      )}

      {/* ─── SEPARADOR HERO → NOSOTROS ─── */}
      {hasSection('hero') && (
        <SectionDivider
          divider={s.dividers?.hero_about}
          color={theme.divider_hero_about_color || theme.about_bg_color}
          gradient={heroAboutDividerGradient}
          sectionHeight={aboutSectionHeight}
          underlayColor={theme.bg_color}
          customClass={aboutDividerClass}
        />
      )}

      {/* ─── ABOUT ─── */}
      {hasSection('about') && s.about.description && (
        <div ref={aboutRef} className="relative overflow-hidden" style={classGradientLayerStyle(theme, 'about_bg', theme.about_bg_color, !!s.about.background_image, aboutDividerClass)}>
          <ParallaxImage imageUrl={s.about.background_image} overlayColor={s.about.background_overlay_color} overlayOpacity={s.about.background_overlay_opacity} backgroundPosition={s.about.background_position} enabled={(s.about.background_fixed ?? parallaxEnabled)} />
          <AboutSection
            about={s.about}
            theme={theme}
            ts={ts}
            headingStyle={headingStyle}
            bodyStyle={bodyStyle}
            showTopBorder={!s.dividers?.hero_about?.enabled}
          />
        </div>
      )}

      {/* ─── ABOUT TEXT ─── */}
      {hasSection('about_text') && s.about_text && (
        <div className="relative overflow-hidden" style={classGradientLayerStyle(theme, 'about_text_bg', theme.about_text_bg_color || theme.bg_color, !!s.about_text.background_image, sanitizeCssClassList(s.about_text.custom_class))}>
          <ParallaxImage imageUrl={s.about_text.background_image} overlayColor={s.about_text.background_overlay_color} overlayOpacity={s.about_text.background_overlay_opacity} backgroundPosition={s.about_text.background_position} enabled={(s.about_text.background_fixed ?? parallaxEnabled)} />
          <AboutTextSection
            aboutText={s.about_text}
            theme={theme}
            ts={ts}
            headingStyle={headingStyle}
            bodyStyle={bodyStyle}
          />
        </div>
      )}

      {/* ─── MAIN SERVICE ─── */}
      {hasSection('main_service') && s.main_service.title && (
        <div id="servicios" className="relative overflow-hidden" style={classGradientLayerStyle(theme, 'main_service_bg', theme.main_service_bg_color, !!s.main_service.background_image, sanitizeCssClassList(s.main_service.custom_class))}>
          <ParallaxImage imageUrl={s.main_service.background_image} overlayColor={s.main_service.background_overlay_color} overlayOpacity={s.main_service.background_overlay_opacity} backgroundPosition={s.main_service.background_position} enabled={(s.main_service.background_fixed ?? parallaxEnabled)} />
          <MainServiceSection
            mainService={s.main_service}
            theme={theme}
            ts={ts}
            headingStyle={headingStyle}
            bodyStyle={bodyStyle}
            getIcon={getIcon}
          />
        </div>
      )}

      {/* ─── SECONDARY SERVICES ─── */}
      {hasSection('secondary_services') && s.secondary_services.items.length > 0 && (
        <div id={hasSection('main_service') && s.main_service.title ? undefined : 'servicios'} className="relative overflow-hidden" style={classGradientLayerStyle(theme, 'secondary_services_bg', theme.secondary_services_bg_color || theme.bg_color, !!s.secondary_services.background_image, sanitizeCssClassList(s.secondary_services.custom_class))}>
          <ParallaxImage imageUrl={s.secondary_services.background_image} overlayColor={s.secondary_services.background_overlay_color} overlayOpacity={s.secondary_services.background_overlay_opacity} backgroundPosition={s.secondary_services.background_position} enabled={(s.secondary_services.background_fixed ?? parallaxEnabled)} />
          <SecondaryServicesSection
            secondaryServices={s.secondary_services}
            theme={theme}
            ts={ts}
            headingStyle={headingStyle}
            bodyStyle={bodyStyle}
            getIcon={getIcon}
          />
        </div>
      )}

      {/* ─── WHY CHOOSE US ─── */}
      {hasSection('why_choose_us') && s.why_choose_us.items.length > 0 && (
        <div className="relative overflow-hidden" style={classGradientLayerStyle(theme, 'why_choose_us_bg', theme.why_choose_us_bg_color, !!s.why_choose_us.background_image, sanitizeCssClassList(s.why_choose_us.custom_class))}>
          <ParallaxImage imageUrl={s.why_choose_us.background_image} overlayColor={s.why_choose_us.background_overlay_color} overlayOpacity={s.why_choose_us.background_overlay_opacity} backgroundPosition={s.why_choose_us.background_position} enabled={(s.why_choose_us.background_fixed ?? parallaxEnabled)} />
          <WhyChooseUsSection
            whyChooseUs={s.why_choose_us}
            theme={theme}
            ts={ts}
            headingStyle={headingStyle}
            bodyStyle={bodyStyle}
            getIcon={getIcon}
          />
        </div>
      )}

      {/* ─── GALLERY ─── */}
      {hasSection('gallery') && galleryImages.length > 0 && (
        <div id="galeria" className="relative overflow-hidden" style={classGradientLayerStyle(theme, 'gallery_bg', theme.gallery_bg_color, !!s.gallery.background_image, sanitizeCssClassList(s.gallery.custom_class))}>
          <ParallaxImage imageUrl={s.gallery.background_image} overlayColor={s.gallery.background_overlay_color} overlayOpacity={s.gallery.background_overlay_opacity} backgroundPosition={s.gallery.background_position} enabled={(s.gallery.background_fixed ?? parallaxEnabled)} />
          <GallerySection
            gallery={s.gallery}
            galleryImages={galleryImages}
            theme={theme}
            ts={ts}
            headingStyle={headingStyle}
            bodyStyle={bodyStyle}
            onImageClick={(i) => setLightboxIndex(i)}
          />
        </div>
      )}

      {/* ─── LIGHTBOX ─── */}
      {lightboxIndex !== null && galleryImages.length > 0 && (
        <Lightbox
          galleryImages={galleryImages}
          lightboxIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onPrev={() => setLightboxIndex((lightboxIndex - 1 + galleryImages.length) % galleryImages.length)}
          onNext={() => setLightboxIndex((lightboxIndex + 1) % galleryImages.length)}
        />
      )}

      {/* ─── BANNER ─── */}
      {hasSection('banner') && (s.banner.title || s.banner.subtitle || s.banner.description || s.banner.button_text || s.banner.image_url) && (
        <section className={`${bannerCustomClass ? `${bannerCustomClass} ` : ''}relative py-32 sm:py-40 px-5 sm:px-8 lg:px-12 overflow-hidden`}>
          <ParallaxImage imageUrl={s.banner.image_url} backgroundPosition={s.banner.background_position} enabled={(s.banner.background_fixed ?? parallaxEnabled)}>
            {!bannerCustomClass && (s.banner.image_url ? (
              <div className="absolute inset-0" style={{ backgroundColor: s.banner.overlay_color, opacity: s.banner.overlay_opacity / 100 }} />
            ) : (
              <div className="absolute inset-0" style={{ backgroundColor: s.banner.overlay_color, ...(bannerGradient ? { backgroundImage: bannerGradient } : {}) }} />
            ))}
          </ParallaxImage>
          <div className="relative z-10 max-w-4xl mx-auto text-center">
            {s.banner.title && (
              <h2 style={{ ...headingStyle, color: theme.banner_title_color || '#ffffff', fontWeight: 300, fontFamily: "'Dancing Script', cursive", fontSize: fontSize(theme.banner_title_size), ...textStyleExtras(theme, 'banner_title') }} className="text-4xl sm:text-5xl lg:text-6xl tracking-tight mb-6">
                {s.banner.title}
              </h2>
            )}
            {s.banner.subtitle && (
              <p style={{ ...bodyStyle, color: theme.banner_subtitle_color || 'rgba(255,255,255,0.7)', fontFamily: "'Dancing Script', cursive", fontSize: fontSize(theme.banner_subtitle_size), ...textStyleExtras(theme, 'banner_subtitle') }} className="text-lg sm:text-xl max-w-2xl mx-auto leading-relaxed">
                {s.banner.subtitle}
              </p>
            )}
            {s.banner.description && (
              <p style={{ ...bodyStyle, color: theme.banner_text_color || 'rgba(255,255,255,0.5)', fontSize: fontSize(theme.banner_text_size), ...textStyleExtras(theme, 'banner_text') }} className="text-base max-w-2xl mx-auto leading-relaxed mt-4">
                {s.banner.description}
              </p>
            )}
            {s.banner.button_text && s.banner.button_url && (
              <a
                href={s.banner.button_url}
                className={`inline-flex items-center gap-2 mt-8 px-8 py-4 text-sm font-black uppercase tracking-wider text-white transition-all duration-200 hover:scale-[1.03] hover:shadow-xl active:scale-[0.98] ${ts.buttonRadius}`}
                style={{
                  backgroundColor: theme.button_color || theme.primary_color,
                  fontSize: fontSize(theme.shop_invite_button_size),
                }}
              >
                {s.banner.button_text}
              </a>
            )}
          </div>
        </section>
      )}

      {/* ─── PLANS ─── */}
      {hasSection('plans') && (
        <div className="relative overflow-hidden" style={classGradientLayerStyle(theme, 'plans_bg', theme.plans_bg_color, !!s.plans.background_image, sanitizeCssClassList(s.plans.custom_class))}>
          <ParallaxImage imageUrl={s.plans.background_image} overlayColor={s.plans.background_overlay_color} overlayOpacity={s.plans.background_overlay_opacity} backgroundPosition={s.plans.background_position} enabled={(s.plans.background_fixed ?? parallaxEnabled)} />
          <PlansSection
            plans={s.plans}
            whatsapp={s.footer?.whatsapp || ''}
            reservasUrl={reservasUrl}
            theme={theme}
            ts={ts}
            headingStyle={headingStyle}
            bodyStyle={bodyStyle}
            getIcon={getIcon}
          />
        </div>
      )}

      {/* ─── TESTIMONIALS ─── */}
      {hasSection('testimonials') && s.testimonials.items.length > 0 && (
        <div className="relative overflow-hidden" style={classGradientLayerStyle(theme, 'testimonials_bg', theme.testimonials_bg_color, !!s.testimonials.background_image, sanitizeCssClassList(s.testimonials.custom_class))}>
          <ParallaxImage imageUrl={s.testimonials.background_image} overlayColor={s.testimonials.background_overlay_color} overlayOpacity={s.testimonials.background_overlay_opacity} backgroundPosition={s.testimonials.background_position} enabled={(s.testimonials.background_fixed ?? parallaxEnabled)} />
          <TestimonialsSection
            testimonials={s.testimonials}
            theme={theme}
            ts={ts}
            headingStyle={headingStyle}
            bodyStyle={bodyStyle}
          />
        </div>
      )}

      {/* ─── SHOP INVITE ─── */}
      {hasSection('shop_invite') && s.shop_invite && s.shop_invite.title && (
        <ShopInviteSection
          shopInvite={s.shop_invite}
          theme={theme}
          ts={ts}
          headingStyle={headingStyle}
          bodyStyle={bodyStyle}
          shopUrl={isModuleEnabled('shop') ? publicPath(isCustomDomain, '/tienda', landing.slug) : null}
          parallax={(s.shop_invite.background_fixed ?? parallaxEnabled)}
        />
      )}

      {/* ─── FAQ ─── */}
      {hasSection('faq') && s.faq.items.length > 0 && (
        <div className="relative overflow-hidden" style={classGradientLayerStyle(theme, 'faq_bg', theme.faq_bg_color, !!s.faq.background_image, sanitizeCssClassList(s.faq.custom_class))}>
          <ParallaxImage imageUrl={s.faq.background_image} overlayColor={s.faq.background_overlay_color} overlayOpacity={s.faq.background_overlay_opacity} backgroundPosition={s.faq.background_position} enabled={(s.faq.background_fixed ?? parallaxEnabled)} />
          <FaqSection
            faq={s.faq}
            theme={theme}
            ts={ts}
            headingStyle={headingStyle}
            bodyStyle={bodyStyle}
          />
        </div>
      )}

      {/* ─── MAP ─── */}
      {hasSection('map') && (s.map.address || s.map.map_url) && (
        <div className="relative overflow-hidden" style={classGradientLayerStyle(theme, 'map_bg', theme.map_bg_color, !!s.map.background_image, sanitizeCssClassList(s.map.custom_class))}>
          <ParallaxImage imageUrl={s.map.background_image} overlayColor={s.map.background_overlay_color} overlayOpacity={s.map.background_overlay_opacity} backgroundPosition={s.map.background_position} enabled={(s.map.background_fixed ?? parallaxEnabled)} />
          <MapSection
            map={s.map}
            theme={theme}
            ts={ts}
            headingStyle={headingStyle}
            bodyStyle={bodyStyle}
          />
        </div>
      )}

      {/* ─── CTA ─── */}
      {hasSection('cta') && s.cta.title && (
        <div style={classGradientLayerStyle(theme, 'cta_bg', theme.cta_bg_color, !!s.cta.image_url, sanitizeCssClassList(s.cta.custom_class))}>
          <CtaSection
            cta={s.cta}
            logoUrl={landing.logo_url}
            logoShape={s.header.logo_shape}
            theme={theme}
            ts={ts}
            headingStyle={headingStyle}
            bodyStyle={bodyStyle}
            whatsapp={s.footer?.whatsapp || ''}
            reservasUrl={reservasUrl}
            parallax={(s.cta.background_fixed ?? parallaxEnabled)}
          />
        </div>
      )}

      {/* ─── SEPARADOR CTA → FOOTER ─── */}
      {hasSection('footer') && (
        <SectionDivider
          divider={s.dividers?.cta_footer}
          color={theme.divider_cta_footer_color || theme.footer_bg_color}
          gradient={ctaFooterDividerGradient}
          sectionHeight={footerSectionHeight}
          underlayColor={theme.bg_color}
          customClass={footerDividerClass}
        />
      )}

      {/* ─── FOOTER ─── */}
      {hasSection('footer') && (
        <div ref={footerRef} className="relative overflow-hidden" style={classGradientLayerStyle(theme, 'footer_bg', theme.footer_bg_color, !!s.footer.background_image, footerDividerClass)}>
          <ParallaxImage imageUrl={s.footer.background_image} overlayColor={s.footer.background_overlay_color} overlayOpacity={s.footer.background_overlay_opacity} backgroundPosition={s.footer.background_position} enabled={(s.footer.background_fixed ?? parallaxEnabled)} />
          <FooterSection
            footer={s.footer}
            menuItems={s.header.menu_items || []}
            logoUrl={landing.logo_url || s.header.logo_image_url}
            logoShape={s.header.logo_shape}
            logoSize={s.header.logo_size}
            slug={landing.slug}
            businessId={isPreview ? null : landing.business_id}
            legalLinksNewTab={isPreview}
            theme={theme}
            ts={ts}
            headingStyle={headingStyle}
            bodyStyle={bodyStyle}
            handleSmoothScroll={handleSmoothScroll}
          />
        </div>
      )}

      {/* ─── ENLACES LEGALES si el footer está oculto ─── */}
      {!hasSection('footer') && (
        <div className="px-5 py-6" style={{ backgroundColor: theme.footer_bg_color }}>
          <LegalFooterLinks
            slug={landing.slug}
            businessId={isPreview ? null : landing.business_id}
            newTab={isPreview}
            className="justify-center text-sm"
            style={{ ...bodyStyle, color: theme.footer_text_color || '#f3f4f6', opacity: 0.6 }}
          />
        </div>
      )}

      {/* ─── MARKETING POPUP (promoción elegida en Promociones y ofertas) ─── */}
      {popupPromotion && (
        <MarketingPopup promotion={popupPromotion} theme={theme} customClass={popupCustomClass} />
      )}

      {/* ─── FLOATING WHATSAPP ─── */}
      {s.footer?.whatsapp && s.footer?.whatsapp_floating_enabled && (
        <FloatingWhatsApp phone={s.footer.whatsapp} />
      )}
    </div>
  );
}
