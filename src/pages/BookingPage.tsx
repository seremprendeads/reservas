import { useEffect, useLayoutEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Calendar } from '../components/Calendar';
import { BookingForm } from '../components/BookingForm';
import { Payment } from '../components/Payment';
import { Confirmation } from '../components/Confirmation';
import { BookingProvider, useBooking } from '../contexts/BookingContext';
import { MapPin, Check, Store, Clock, XCircle } from 'lucide-react';
import { opaqueHex, withAlphaHex, withAlphaPercent } from '../lib/color';
import { supabase, Branding, Service } from '../lib/supabase';
import { getLucideIcon } from '../lib/lucide-icon-map';
import { useBusiness } from '../contexts/BusinessContext';
import { useModuleAccess, ModuleBlockedScreen } from '../modules/subscription';
import { LegalFooterLinks } from '../components/legal/LegalFooterLinks';
import { BiowebLinkWatermark } from '../components/BiowebLinkWatermark';
import { publicPath, usePublicDomain } from '../contexts/PublicDomainContext';
import { brandingFontStack, ensureGoogleFonts } from '../lib/google-fonts';
import { getLandingBrandLogo, type LandingBrandLogo } from '../lib/landing-brand';

// Paleta del ticket: recuadro crema con texto negro grisaceo. Se define acá y
// no con las variables del tema porque el ticket tiene que leerse igual sobre
// el fondo claro u oscuro que haya elegido el negocio.
const CARD = {
  fondo: '#F4EFE6',
  borde: '#E2D9C9',
  texto: '#23211E',
  textoSuave: '#6E675D',
};

function formatDuration(minutes: number) {
  if (!minutes) return null;
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

function ServiceCards({ services, onSelect }: { services: Service[]; onSelect: (s: Service) => void }) {
  const { bookingData } = useBooking();
  const isSingle = services.length === 1;
  const gridCols = services.length <= 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
  return (
    <div className="max-w-4xl mx-auto px-4 py-8 w-full">
      <h2 className="font-sans text-2xl font-bold text-booking-main-title mb-2 text-center">Elegí tu servicio</h2>
      <p className="text-sm text-booking-main-description mb-8 text-center">Seleccioná el servicio que querés reservar</p>
      <div className={`${isSingle ? 'flex flex-wrap justify-center' : `grid ${gridCols}`} gap-6`}>
        {services.map((s) => {
          const isSelected = bookingData.service?.id === s.id;
          const duracion = formatDuration(s.duration_minutes);
          const pack = s.pack;
          const packBg = pack?.bg_color || CARD.fondo;
          const packText = pack?.text_color || CARD.texto;
          const packTextSoft = pack?.text_color || CARD.textoSuave;
          const packAccent = 'var(--booking-primary)';
          return (
            // La tarjeta esta armada como un ticket: cuerpo arriba, perforacion
            // al medio con muescas a los costados, y talon abajo con el precio.
            <div key={s.id}
              className={`relative rounded-md overflow-hidden flex flex-col transition-colors duration-150 border ${
                isSingle ? 'w-full sm:max-w-md' : 'w-full'
              }`}
              style={{
                backgroundColor: packBg,
                borderColor: isSelected ? 'var(--booking-primary)' : CARD.borde,
                boxShadow: isSelected ? '0 0 0 1px var(--booking-primary)' : 'none',
              }}>

              {s.image_url && (
                // A todo el ancho del ticket y con la altura que la foto pida:
                // se ve entera, sin recortar y sin crema a los costados.
                <img src={s.image_url} alt={s.name} className="block w-full h-auto" />
              )}

              <div className="px-5 pt-5 pb-4 flex flex-col flex-1">
                <h3 className="font-display font-bold text-lg leading-snug" style={{ color: packText }}>
                  {s.name}
                </h3>
                {s.description && (
                  <p className="text-sm mt-1.5 leading-relaxed whitespace-pre-line" style={{ color: packTextSoft, opacity: 0.85 }}>
                    {s.description}
                  </p>
                )}
                {!!pack?.features?.length && (
                  <ul className="space-y-2.5 mt-4">
                    {pack.features.map((feature, fi) => {
                      const Icon = getLucideIcon(feature.icon);
                      return (
                        <li key={fi} className="flex items-center gap-3 text-sm" style={{ color: packTextSoft }}>
                          <Icon className="h-4 w-4 shrink-0" style={{ color: packAccent }} />
                          <span className="flex-1 leading-snug">{feature.text}</span>
                          {feature.price && <span className="shrink-0 font-medium whitespace-nowrap">{feature.price}</span>}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {/* Perforacion */}
              <div className="relative h-0">
                <div className="absolute -left-2.5 -top-2.5 w-5 h-5 rounded-full"
                  style={{ backgroundColor: 'var(--booking-bg)' }} />
                <div className="absolute -right-2.5 -top-2.5 w-5 h-5 rounded-full"
                  style={{ backgroundColor: 'var(--booking-bg)' }} />
                <div className="absolute left-4 right-4 top-0 border-t border-dashed"
                  style={{ borderColor: CARD.borde }} />
              </div>

              {/* Talon */}
              <div className="px-5 pt-5 pb-5">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-sm" style={{ color: CARD.textoSuave }}>
                    {duracion || 'Turno'}
                  </span>
                  <span className="text-2xl font-extrabold tabular-nums" style={{ color: CARD.texto, fontFamily: 'var(--booking-font-body)' }}>
                    ${s.price.toLocaleString('es-AR')}
                  </span>
                </div>

                <button onClick={() => onSelect(s)}
                  disabled={isSelected}
                  className="mt-4 w-full py-3 rounded-md text-sm font-semibold transition-opacity duration-150 disabled:cursor-default"
                  style={{
                    backgroundColor: isSelected ? 'transparent' : 'var(--booking-primary)',
                    color: isSelected ? 'var(--booking-primary)' : '#fff',
                    border: isSelected ? '1px solid var(--booking-primary)' : '1px solid transparent',
                  }}>
                  {isSelected ? 'Seleccionado' : 'Elegir'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// Pantalla de vuelta desde Mercado Pago.
//
// Al pagar, MP redirige a /<slug>/reservas?pago=exito|error|pendiente&codigo=XXX
// Esa vuelta ocurre en una pestaña nueva, así que el contexto de la reserva ya
// no existe: no se puede reusar <Confirmation />, que depende de él. Por eso
// esta pantalla se arma solo con lo que viene en la URL.
// ============================================================================
function ResultadoPago({ estado, codigo, slug }: { estado: string; codigo: string | null; slug?: string }) {
  const { isCustomDomain } = usePublicDomain();
  const config = {
    exito: {
      icono: <Check className="h-8 w-8 text-emerald-600" />,
      fondo: 'bg-emerald-50',
      titulo: '¡Pago confirmado!',
      texto: 'Tu turno quedó reservado. Vas a recibir la confirmación por email.',
    },
    pendiente: {
      icono: <Clock className="h-8 w-8 text-amber-600" />,
      fondo: 'bg-amber-50',
      titulo: 'Pago pendiente',
      texto: 'Mercado Pago todavía está procesando el pago. Cuando se acredite, tu turno se confirma solo.',
    },
    error: {
      icono: <XCircle className="h-8 w-8 text-red-600" />,
      fondo: 'bg-red-50',
      titulo: 'No se pudo completar el pago',
      texto: 'El pago no se procesó, así que el turno no quedó reservado. Podés intentar de nuevo.',
    },
  }[estado] ?? {
    icono: <Clock className="h-8 w-8 text-gray-500" />,
    fondo: 'bg-gray-50',
    titulo: 'Estado del pago',
    texto: 'No pudimos determinar el estado del pago. Consultá con el negocio.',
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-sm">
        <div className={`mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full ${config.fondo}`}>
          {config.icono}
        </div>
        <h1 className="text-xl font-semibold text-gray-900">{config.titulo}</h1>
        <p className="mt-2 text-sm leading-relaxed text-gray-600">{config.texto}</p>
        {codigo && (
          <div className="mt-5 rounded-xl bg-gray-50 px-4 py-3">
            <p className="text-xs uppercase tracking-wider text-gray-500">Código de reserva</p>
            <p className="mt-1 font-mono text-lg font-semibold text-gray-900">{codigo}</p>
          </div>
        )}
        <a
          href={publicPath(isCustomDomain, '/reservas', slug)}
          className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-xl bg-gray-900 px-5 text-sm font-semibold text-white transition-colors hover:bg-gray-800"
        >
          {estado === 'error' ? 'Intentar de nuevo' : 'Volver'}
        </a>
      </div>
    </div>
  );
}

const BRANDING_CACHE_PREFIX = 'reservas_branding_';

function readCachedBranding(slug?: string): Branding | null {
  if (!slug) return null;
  try {
    const raw = localStorage.getItem(`${BRANDING_CACHE_PREFIX}${slug}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') return parsed as Branding;
  } catch {
    // Ignorar cache invalida o llena
  }
  return null;
}

function BookingContent({ forcedSlug }: { forcedSlug?: string }) {
  const { step, setStep, bookingData, setSelectedService } = useBooking();
  const { slug: urlSlug } = useParams<{ slug: string }>();
  // forcedSlug lo usa la ruta "/reservas" (dominio raiz, sin :slug en la URL)
  // para resolver siempre el negocio "bioweblink" — mismo patron que "/" en
  // LandingPage. Sin esto, un visitante sin sesion previa en el navegador
  // (sin business_id en localStorage) ve una pantalla en blanco: nada le
  // avisa a BusinessContext que negocio mostrar.
  const slug = forcedSlug || urlSlug;
  const { business, setBusinessBySlug } = useBusiness();
  const { isModuleEnabled } = useModuleAccess();
  const { isCustomDomain } = usePublicDomain();
  const [branding, setBranding] = useState<Branding | null>(() => readCachedBranding(slug));
  const [brandingLoaded, setBrandingLoaded] = useState(() => !!readCachedBranding(slug));
  const [landingBrand, setLandingBrand] = useState<LandingBrandLogo>({ logoUrl: '', logoShape: '' });
  const [services, setServices] = useState<Service[]>([]);

  useEffect(() => {
    // Comparar contra business?.slug (no solo si ya hay ALGUN negocio
    // cargado): si el navegador tiene otro negocio guardado de una visita
    // anterior (ej. entro primero a bioweblink.com y despues a
    // bioweblink.com/tatoo/reservas), habia que cambiar de negocio igual.
    // Antes, con "!business?.id", una vez cargado cualquier negocio ya no se
    // volvia a llamar setBusinessBySlug y quedaba mostrando el negocio
    // equivocado.
    if (!slug || business?.slug === slug) return;
    setBusinessBySlug(slug);
  }, [slug, business?.slug, setBusinessBySlug]);

  // Estos dos useEffect deben correr en todos los renders, en el mismo
  // orden — antes vivian despues de los returns tempranos de mas abajo
  // (modulo bloqueado / vuelta de pago), asi que en un render donde alguno
  // de esos returns se activaba, React llamaba menos hooks que en el
  // render anterior y tiraba "Rendered fewer hooks than expected",
  // rompiendo la pantalla en vez de mostrar el aviso correspondiente.
  useEffect(() => {
    if (!document.getElementById('mp-sdk')) {
      const script = document.createElement('script');
      script.id = 'mp-sdk';
      script.src = 'https://sdk.mercadopago.com/js/v2';
      document.head.appendChild(script);
    }
  }, []);

  useEffect(() => {
    const cached = readCachedBranding(slug);
    setBranding(cached);
    setBrandingLoaded(!!cached);
    setLandingBrand({ logoUrl: '', logoShape: '' });
  }, [slug]);

  useEffect(() => {
    if (!business?.id) return;
    if (slug && business.slug !== slug) return;

    let cancelled = false;
    Promise.all([
      supabase.from('branding').select('*').eq('business_id', business.id).maybeSingle(),
      supabase.from('services').select('*').eq('business_id', business.id).eq('is_active', true).order('sort_order'),
      slug
        ? supabase
          .from('landing_pages')
          .select('logo_url, sections')
          .eq('slug', slug)
          .eq('status', 'published')
          .maybeSingle()
        : Promise.resolve({ data: null }),
    ]).then(([brandingRes, servicesRes, landingRes]) => {
      if (cancelled) return;
      if (brandingRes.data) {
        const next = brandingRes.data as Branding;
        setBranding(next);
        if (slug) {
          try {
            localStorage.setItem(`${BRANDING_CACHE_PREFIX}${slug}`, JSON.stringify(next));
          } catch {
            // Sin espacio o modo privado: seguimos sin cache
          }
        }
      }
      setLandingBrand(getLandingBrandLogo(landingRes.data));
      if (servicesRes.data) setServices(servicesRes.data);
      setBrandingLoaded(true);
    }).catch(() => {
      if (!cancelled) setBrandingLoaded(true);
    });

    return () => { cancelled = true; };
  }, [business?.id, business?.slug, slug]);

  const b = branding;
  const primaryColor = b?.primary_color || '#059669';
  const primaryHover = b?.primary_color ? (() => {
    const num = parseInt(opaqueHex(b.primary_color).replace('#', ''), 16);
    const r = Math.max(0, (num >> 16) - 30);
    const g = Math.max(0, ((num >> 8) & 0xFF) - 30);
    const b2 = Math.max(0, (num & 0xFF) - 30);
    return `#${(r << 16 | g << 8 | b2).toString(16).padStart(6, '0')}`;
  })() : '#047857';
  const bgColor = b?.background_color || '#111827';
  const cardBg = b?.card_bg_color || '#1f2937';
  const headerColor = b?.header_color || cardBg;
  const headerOpacity = b?.header_opacity ?? 26;
  const textColor = b?.text_color || '#ffffff';
  const mutedColor = b?.muted_color || '#e6e6e6';
  const captionColor = b?.caption_color || '#e6e6e6';
  const headerTitleColor = b?.header_title_color || textColor;
  const headerDescriptionColor = b?.header_description_color || mutedColor;
  const mainTitleColor = b?.main_title_color || textColor;
  const mainDescriptionColor = b?.main_description_color || captionColor;
  const logoUrl = landingBrand.logoUrl || b?.logo_url || '';
  const logoShape = landingBrand.logoShape || b?.logo_shape || 'circle';
  const title = b?.title || 'Reserva tu Turno';
  const subtitle = b?.subtitle || 'Implementación digital para servicios';
  const bgImageUrl = b?.background_image_url || '';
  const bgOpacity = b?.bg_opacity ?? 80;
  const overlayColor = b?.overlay_color || b?.background_color || '#111827';
  const showShopButton = b?.shop_config?.general?.show_in_booking !== false;
  const fontHeading = b?.font_heading || 'Newsreader';
  const fontBody = b?.font_body || 'Inter';

  useLayoutEffect(() => {
    if (!b) return;
    const root = document.documentElement;
    const primaryLight = withAlphaHex(primaryColor, '1a');
    root.style.setProperty('--booking-primary', primaryColor);
    root.style.setProperty('--booking-primary-hover', primaryHover);
    root.style.setProperty('--booking-primary-light', primaryLight);
    root.style.setProperty('--booking-bg', bgColor);
    root.style.setProperty('--booking-card-bg', cardBg);
    root.style.setProperty('--booking-text', textColor);
    root.style.setProperty('--booking-text-muted', mutedColor);
    root.style.setProperty('--booking-caption', captionColor);
    root.style.setProperty('--booking-main-title', mainTitleColor);
    root.style.setProperty('--booking-main-description', mainDescriptionColor);
    root.style.setProperty('--booking-border', withAlphaHex(mutedColor, '33'));
    root.style.setProperty('--booking-ring', primaryColor);
    root.style.setProperty('--booking-input-bg', cardBg);
    root.style.setProperty('--booking-success', '#22c55e');
    root.style.setProperty('--booking-warning', '#f59e0b');
    root.style.setProperty('--booking-error', '#ef4444');
    root.style.setProperty('--booking-font-heading', brandingFontStack(fontHeading, 'heading'));
    root.style.setProperty('--booking-font-body', brandingFontStack(fontBody, 'body'));
    ensureGoogleFonts([fontHeading, fontBody]);
    return () => {
      root.style.removeProperty('--booking-font-heading');
      root.style.removeProperty('--booking-font-body');
    };
  }, [b]); // eslint-disable-line react-hooks/exhaustive-deps

  if (business && !isModuleEnabled('reservas')) {
    return <ModuleBlockedScreen moduleId="reservas" />;
  }

  // Vuelta desde Mercado Pago: se muestra el resultado en lugar del flujo.
  const params = new URLSearchParams(window.location.search);
  const estadoPago = params.get('pago');
  if (estadoPago) {
    return <ResultadoPago estado={estadoPago} codigo={params.get('codigo')} slug={slug} />;
  }

  // Esperar a tener el branding (o su cache) antes de pintar: si se renderiza
  // antes, aparece la plantilla general y despues salta a los colores elegidos.
  if (!brandingLoaded) {
    return <div className="min-h-screen" />;
  }

  const stepIndex = ['services', 'calendar', 'form', 'payment', 'confirmation'];
  const stepLabels = ['Servicio', 'Fecha y hora', 'Tus datos', 'Pago', 'Confirmación'];

  const handleSelectService = (service: Service) => {
    setSelectedService(service);
    setStep('calendar');
  };

  const bookingCssVars = {
    '--booking-primary': primaryColor,
    '--booking-primary-hover': primaryHover,
    '--booking-primary-light': withAlphaHex(primaryColor, '1a'),
    '--booking-bg': bgColor,
    '--booking-card-bg': cardBg,
    '--booking-text': textColor,
    '--booking-text-muted': mutedColor,
    '--booking-caption': captionColor,
    '--booking-main-title': mainTitleColor,
    '--booking-main-description': mainDescriptionColor,
    '--booking-border': withAlphaHex(mutedColor, '33'),
    '--booking-ring': primaryColor,
    '--booking-input-bg': cardBg,
    '--booking-font-heading': brandingFontStack(fontHeading, 'heading'),
    '--booking-font-body': brandingFontStack(fontBody, 'body'),
  } as React.CSSProperties;

  return (
    <div className="relative min-h-screen flex flex-col" style={{ ...bookingCssVars, backgroundColor: bgColor }}>
      {/* Fondo global detrás de todo */}
      {bgImageUrl && (
        <div className="fixed inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${bgImageUrl})` }}>
          <div className="absolute inset-0" style={{ backgroundColor: withAlphaPercent(overlayColor, bgOpacity) }} />
        </div>
      )}

      {/* Header fijo con blur */}
      <header className="sticky top-0 z-50 backdrop-blur-xl border-b border-black/5" style={{
        backgroundColor: withAlphaPercent(headerColor, headerOpacity),
      }}>
        <div className="max-w-6xl mx-auto px-6 py-5 flex items-center justify-center">
          <div className="flex items-center gap-4">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt="Logo"
                className={
                  logoShape === 'square'
                    ? 'h-11 sm:h-14 w-auto max-w-[200px] object-contain'
                    : 'h-11 w-11 rounded-full object-cover'
                }
              />
            ) : (
              <div className="flex h-11 w-11 items-center justify-center rounded-xl" style={{ backgroundColor: primaryColor }}>
                <svg className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              </div>
            )}
            <div>
              <span className="font-sans text-xl font-bold" style={{ color: headerTitleColor }}>{title}</span>
              {subtitle && <p className="text-sm" style={{ color: headerDescriptionColor }}>{subtitle}</p>}
            </div>
          </div>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
            {showShopButton && (
            <a
            href={publicPath(isCustomDomain, '/tienda', slug || business?.slug)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 hover:scale-[1.03] hover:shadow-lg active:scale-[0.98]"
            style={{
              // Antes usaba primaryColor de fondo, el mismo color del encabezado,
              // así que el botón se camuflaba y parecía texto suelto.
              // Fondo translúcido + borde: contrasta con cualquier color de header.
              backgroundColor: 'rgba(255,255,255,0.18)',
              color: headerTitleColor,
              border: `1px solid ${withAlphaHex(headerTitleColor, '55')}`,
              boxShadow: '0 2px 8px rgba(0,0,0,0.12)',
            }}
          >
            Tienda
            <Store className="w-4 h-4" />
            </a>
            )}
        </div>
      </header>

      {/* Contenido principal */}
      <div className="flex-1 relative">
        <div className="relative z-10">
          {/* Progress Steps - solos si hay servicio seleccionado */}
          {bookingData.service && (
    <div className="max-w-4xl mx-auto px-6 py-10 w-full">
              <div className="flex items-center justify-center gap-1 sm:gap-3 mb-6 sm:mb-8 overflow-x-auto px-2">
                {['services', 'calendar', 'form', 'payment', 'confirmation'].map((s, i) => (
                  <div key={s} className="flex items-center">
                    <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-[10px] sm:text-sm font-semibold shrink-0 transition-all duration-200"
                      style={{
                        backgroundColor: step === s || stepIndex.indexOf(step) > i ? primaryColor : '#e5e7eb',
                        color: step === s || stepIndex.indexOf(step) > i ? '#fff' : '#6b7280'
                      }}
                    >
                      {i + 1}
                    </div>
                    {i < 4 && (
                      <div className="w-6 sm:w-16 h-1 mx-1 sm:mx-2 rounded-full transition-all duration-200"
                        style={{ backgroundColor: stepIndex.indexOf(step) > i ? primaryColor : '#e5e7eb' }}
                      />
                    )}
                  </div>
                ))}
              </div>

              <div className="flex justify-center gap-3 sm:gap-6 text-[10px] sm:text-sm mb-6 sm:mb-8 flex-wrap px-2 text-center" style={{ color: captionColor }}>
                {stepLabels.map((label, i) => (
                  <span key={label} className="whitespace-nowrap" style={{ fontWeight: stepIndex.indexOf(step) === i ? 600 : 400, color: stepIndex.indexOf(step) === i ? primaryColor : captionColor }}>
                    {label}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Main Content */}
          <main className="max-w-6xl mx-auto px-6 pb-16 w-full overflow-hidden">
            {step === 'services' && (
              <ServiceCards services={services} onSelect={handleSelectService} />
            )}
            {step === 'calendar' && <Calendar />}
            {step === 'form' && <BookingForm />}
            {step === 'payment' && <Payment />}
            {step === 'confirmation' && <Confirmation />}
          </main>
        </div>
      </div>

      {/* Footer */}
      <footer className="relative z-10 py-5 border-t" style={{ backgroundColor: cardBg, borderColor: withAlphaHex(textColor, '10') }}>
        <div className="max-w-6xl mx-auto px-6 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs" style={{ color: captionColor }}>
            <MapPin className="w-3 h-3" />
            Buenos Aires, Argentina
          </div>
          <div className="flex items-center gap-3">
            <p className="text-xs" style={{ color: captionColor }}>
              Pagos seguros con Mercado Pago
            </p>
            <BiowebLinkWatermark compact />
          </div>
        </div>
        {/* Enlaces legales del negocio */}
        <div className="max-w-6xl mx-auto px-6 mt-3">
          <LegalFooterLinks slug={slug || business?.slug} className="text-xs" style={{ color: captionColor }} />
        </div>
      </footer>
    </div>
  );
}

export function BookingPage({ slug }: { slug?: string } = {}) {
  return (
    <BookingProvider>
      <BookingContent forcedSlug={slug} />
    </BookingProvider>
  );
}