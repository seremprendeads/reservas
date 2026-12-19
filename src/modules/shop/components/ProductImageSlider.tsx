import { useState, useRef, useCallback, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Package, X, ZoomIn } from 'lucide-react';

interface ProductImageSliderProps {
  images: string[];
  alt: string;
  compact?: boolean;
  zoomable?: boolean;
  className?: string;
}

export function ProductImageSlider({ images, alt, compact = false, zoomable = false, className = '' }: ProductImageSliderProps) {
  const [current, setCurrent] = useState(0);
  const [transitioning, setTransitioning] = useState(false);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchDelta, setTouchDelta] = useState(0);
  const [zoom, setZoom] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [lightbox, setLightbox] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const suppressClickRef = useRef(false);
  const suppressTimerRef = useRef<number | null>(null);

  const validImages = images.filter(Boolean);
  const hasMultiple = validImages.length > 1;
  const currentImage = validImages[current] || validImages[0];

  const goTo = useCallback((index: number) => {
    if (transitioning || index === current) return;
    setTransitioning(true);
    setCurrent(index);
    setTimeout(() => setTransitioning(false), 350);
  }, [current, transitioning]);

  const goPrev = useCallback(() => {
    goTo(current === 0 ? validImages.length - 1 : current - 1);
  }, [current, validImages.length, goTo]);

  const goNext = useCallback(() => {
    goTo(current === validImages.length - 1 ? 0 : current + 1);
  }, [current, validImages.length, goTo]);

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStart(e.touches[0].clientX);
    setTouchDelta(0);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStart === null) return;
    setTouchDelta(e.touches[0].clientX - touchStart);
  };

  const handleTouchEnd = () => {
    if (Math.abs(touchDelta) > 50) {
      if (touchDelta > 0) goPrev();
      else goNext();
      suppressClickRef.current = true;
      if (suppressTimerRef.current) window.clearTimeout(suppressTimerRef.current);
      suppressTimerRef.current = window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 400);
    }
    setTouchStart(null);
    setTouchDelta(0);
  };

  // Si el navegador cancela el gesto a mitad de camino (pasa seguido en
  // pantallas tactiles, ej. cuando el swipe se confunde con un gesto de
  // navegacion del navegador), nunca llega el touchend — sin esto, la
  // imagen quedaba trabada a mitad de camino entre dos fotos para siempre.
  const handleTouchCancel = () => {
    setTouchStart(null);
    setTouchDelta(0);
  };

  useEffect(() => {
    setCurrent(0);
  }, [images]);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLightbox(false);
    };
    window.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [lightbox]);

  useEffect(() => () => {
    if (suppressTimerRef.current) window.clearTimeout(suppressTimerRef.current);
  }, []);

  const handleZoomMove = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!zoomable) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const x = Math.max(0, Math.min(rect.width, event.clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height, event.clientY - rect.top));
    setZoom({ x, y, width: rect.width, height: rect.height });
  };

  const handleOpenLightbox = () => {
    if (!zoomable) return;
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    setZoom(null);
    setLightbox(true);
  };

  const LENS_SIZE = 160;
  const ZOOM_FACTOR = 2.5;
  const lensStyle = zoom && currentImage
    ? {
        width: LENS_SIZE,
        height: LENS_SIZE,
        left: zoom.x,
        top: zoom.y,
        backgroundImage: `url(${JSON.stringify(currentImage)})`,
        backgroundSize: `${zoom.width * ZOOM_FACTOR}px ${zoom.height * ZOOM_FACTOR}px`,
        backgroundPosition: `${LENS_SIZE / 2 - zoom.x * ZOOM_FACTOR}px ${LENS_SIZE / 2 - zoom.y * ZOOM_FACTOR}px`,
      }
    : null;

  if (validImages.length === 0) {
    return (
      <div className={`w-full h-full flex items-center justify-center rounded-2xl ${className}`} style={{ backgroundColor: 'var(--booking-primary-light)' }}>
        <Package className={compact ? 'w-10 h-10' : 'w-20 h-20'} style={{ color: 'var(--booking-primary)' }} />
      </div>
    );
  }

  const thumbSize = compact ? 'w-10 h-10' : 'w-14 h-14';
  const thumbBorder = compact ? 'border' : 'border-2';

  return (
    <div className={`flex flex-col ${className}`}>
      <div
        ref={containerRef}
        className={`relative overflow-hidden select-none ${zoomable ? 'cursor-zoom-in' : ''}`}
        style={{ touchAction: 'pan-y' }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchCancel}
        onMouseEnter={zoomable ? handleZoomMove : undefined}
        onMouseMove={zoomable ? handleZoomMove : undefined}
        onMouseLeave={zoomable ? () => setZoom(null) : undefined}
        onClick={zoomable ? handleOpenLightbox : undefined}
      >
        <div className="aspect-square relative">
          <div
            className="absolute inset-0 flex w-full transition-transform duration-300 ease-out"
            style={{ transform: `translateX(-${current * 100}%)${touchStart !== null ? ` translateX(${touchDelta}px)` : ''}` }}
          >
            {validImages.map((img, i) => (
              <div key={i} className="w-full min-w-0 h-full shrink-0 overflow-hidden">
                <img src={img} alt={`${alt} ${i + 1}`} className="w-full h-full object-cover" draggable={false} />
              </div>
            ))}
          </div>

          {hasMultiple && !compact && (
            <>
              <button onClick={(event) => { event.stopPropagation(); goPrev(); }} className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/30 text-white flex items-center justify-center hover:bg-black/50 transition-all duration-200 backdrop-blur-md shadow-lg">
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button onClick={(event) => { event.stopPropagation(); goNext(); }} className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/30 text-white flex items-center justify-center hover:bg-black/50 transition-all duration-200 backdrop-blur-md shadow-lg">
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}

          {hasMultiple && (
            <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-black/40 text-white text-xs font-medium backdrop-blur-md shadow-sm">
              {current + 1}/{validImages.length}
            </div>
          )}

          {zoomable && (
            <div className="pointer-events-none absolute left-3 top-3 z-10 flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-md shadow-sm">
              <ZoomIn className="h-3.5 w-3.5" /> Ampliar
            </div>
          )}

          {lensStyle && (
            <div
              className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_4px_24px_rgba(0,0,0,0.4)]"
              style={lensStyle}
            />
          )}
        </div>
      </div>

      {hasMultiple && (
        <div className="flex gap-2 mt-3 overflow-x-auto pb-1 justify-center">
          {validImages.map((img, i) => (
            <button
              key={i}
              onClick={() => goTo(i)}
              className={`${thumbSize} rounded-xl overflow-hidden shrink-0 ${thumbBorder} transition-all duration-200 ${i === current ? 'opacity-100' : 'opacity-40 hover:opacity-70'}`}
              style={{ borderColor: i === current ? 'var(--booking-primary)' : 'transparent' }}
            >
              <img src={img} alt="" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}

      {lightbox && currentImage && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${alt} ampliada`}
          onClick={() => setLightbox(false)}
        >
          <button
            type="button"
            onClick={(event) => { event.stopPropagation(); setLightbox(false); }}
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition-colors hover:bg-white/25"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={currentImage}
            alt={alt}
            className="max-h-full max-w-full select-none object-contain"
            onClick={(event) => event.stopPropagation()}
          />
          {hasMultiple && (
            <div className="absolute bottom-5 rounded-full bg-black/50 px-3 py-1 text-xs font-medium text-white backdrop-blur-md">
              {current + 1}/{validImages.length}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
