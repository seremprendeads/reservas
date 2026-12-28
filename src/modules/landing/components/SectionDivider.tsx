import { useEffect, useId, useRef, useState } from 'react';
import type { LandingDivider } from '../types';
import { getDividerPath, clampDividerHeight, DIVIDER_VIEWBOX } from '../lib/dividers';
import type { GradientSpec } from '../lib/section-bg';

// El svg se dibuja un poco mas alto que el solapamiento y se baja la misma
// cantidad dentro de la seccion siguiente. El margen sigue siendo -height (el
// corte queda en el limite exacto entre secciones), pero la onda queda pintada
// 2px por encima de la union: al ser el MISMO color que la seccion de abajo,
// esos 2px son invisibles y tapan el seam de 1px que dejaba el antialiasing del
// borde del svg.
const BLEED = 2;
const VIEWBOX_WIDTH = 1440;
const VIEWBOX_HEIGHT = 100;

interface SectionDividerProps {
  /** Configuración guardada en sections.dividers */
  divider: LandingDivider | undefined | null;
  /** Color de la sección de ABAJO. Es lo único que se pinta. */
  color: string;
  /** Degradado de la sección de ABAJO (si está activo, el separador lo hereda). */
  gradient?: GradientSpec | null;
  /** Altura renderizada de la sección de ABAJO, para alinear el degradado. */
  sectionHeight?: number;
  /** Fondo real detrás de la sección (raíz de la landing), para componer colores con transparencia. */
  underlayColor?: string;
  /** Clase CSS personalizada de la sección de ABAJO (patrones como bg-cuadricula / bg-puntos). */
  customClass?: string;
}

/**
 * Separador de onda entre dos secciones.
 *
 * Estrategia: OVERLAP.
 * El contenedor NO pinta fondo propio y se sube con marginTop negativo, por lo
 * que se monta sobre los últimos px de la sección anterior. Solo se pinta el
 * <path> con el color (o degradado) de la sección siguiente.
 */
export function SectionDivider({ divider, color, gradient, sectionHeight = 0, underlayColor, customClass }: SectionDividerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const rawId = useId();
  const gradientId = `divider-gradient-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const enabled = !!divider?.enabled;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => setWidth(el.getBoundingClientRect().width);
    update();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    ro?.observe(el);
    window.addEventListener('resize', update);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [enabled]);

  if (!divider?.enabled) return null;

  const height = clampDividerHeight(divider.height);
  const path = getDividerPath(divider.shape);
  const svgHeight = height + BLEED;

  let vector: { x1: number; y1: number; x2: number; y2: number } | null = null;
  if (gradient && width > 0 && sectionHeight > 0) {
    const effectiveAngle = divider.flip ? -gradient.angle : gradient.angle;
    const rad = (effectiveAngle * Math.PI) / 180;
    const dirX = Math.sin(rad);
    const dirY = -Math.cos(rad);
    const length = Math.abs(width * dirX) + Math.abs(sectionHeight * dirY);
    const centerX = width / 2;
    const centerY = height + sectionHeight / 2;
    const scaleX = width / VIEWBOX_WIDTH;
    const scaleY = svgHeight / VIEWBOX_HEIGHT;
    const denom = (dirX * scaleX) ** 2 + (dirY * scaleY) ** 2;
    const vectorX = denom > 0 ? (length * dirX * scaleX) / denom : 0;
    const vectorY = denom > 0 ? (length * dirY * scaleY) / denom : 0;
    const center = {
      x: (centerX * VIEWBOX_WIDTH) / width,
      y: (centerY * VIEWBOX_HEIGHT) / svgHeight,
    };
    vector = {
      x1: center.x - vectorX / 2,
      y1: center.y - vectorY / 2,
      x2: center.x + vectorX / 2,
      y2: center.y + vectorY / 2,
    };
  }

  const maskSvg = customClass
    ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${DIVIDER_VIEWBOX}" preserveAspectRatio="none"><path d="${path}" fill="#fff"${divider.flip ? ` transform="translate(${VIEWBOX_WIDTH} 0) scale(-1 1)"` : ''}/></svg>`
    : '';
  const maskUrl = customClass ? `url("data:image/svg+xml,${encodeURIComponent(maskSvg)}")` : undefined;
  const hasGradient = !!(vector && gradient);

  const maskStyle = {
    WebkitMaskImage: maskUrl,
    maskImage: maskUrl,
    WebkitMaskSize: '100% 100%',
    maskSize: '100% 100%',
    WebkitMaskRepeat: 'no-repeat',
    maskRepeat: 'no-repeat',
  } as const;

  const gradientDefs = hasGradient && gradient ? (
    <defs>
      <linearGradient
        id={gradientId}
        gradientUnits="userSpaceOnUse"
        x1={vector!.x1}
        y1={vector!.y1}
        x2={vector!.x2}
        y2={vector!.y2}
        spreadMethod="pad"
      >
        <stop offset="0%" stopColor={gradient.from} />
        {gradient.mid && <stop offset="50%" stopColor={gradient.mid} />}
        <stop offset="100%" stopColor={gradient.to} />
      </linearGradient>
    </defs>
  ) : null;

  const basePaths = (
    <>
      {gradientDefs}
      {underlayColor && <path d={path} fill={underlayColor} />}
      <path d={path} fill={color} />
      {hasGradient && <path d={path} fill={`url(#${gradientId})`} />}
    </>
  );

  const patternBackground = hasGradient ? { backgroundColor: 'transparent' } : undefined;
  const patternLayer = sectionHeight > 0 ? (
    <>
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height,
          overflow: 'hidden',
          transform: 'scaleY(-1)',
        }}
      >
        <div
          className={customClass}
          style={{ width: '100%', height: sectionHeight, ...patternBackground }}
        />
      </div>
      <div
        className={customClass}
        style={{
          position: 'absolute',
          top: height,
          left: 0,
          width: '100%',
          height: sectionHeight,
          ...patternBackground,
        }}
      />
    </>
  ) : (
    <div
      className={customClass}
      style={{
        position: 'absolute',
        inset: 0,
        backgroundPositionY: `${height}px`,
        ...patternBackground,
      }}
    />
  );

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      style={{
        position: 'relative',
        zIndex: 1,
        marginTop: -height,
        marginBottom: -BLEED,
        lineHeight: 0,
        pointerEvents: 'none',
      }}
    >
      {customClass ? (
        hasGradient ? (
          <div style={{ position: 'relative', height: svgHeight, width: '100%' }}>
            <svg
              viewBox={DIVIDER_VIEWBOX}
              preserveAspectRatio="none"
              focusable="false"
              style={{
                position: 'absolute',
                inset: 0,
                display: 'block',
                width: '100%',
                height: '100%',
                transform: divider.flip ? 'scaleX(-1)' : undefined,
              }}
            >
              {basePaths}
            </svg>
            <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', ...maskStyle }}>
              {patternLayer}
            </div>
          </div>
        ) : (
          <div
            style={{
              position: 'relative',
              height: svgHeight,
              width: '100%',
              overflow: 'hidden',
              backgroundColor: underlayColor,
              ...maskStyle,
            }}
          >
            {patternLayer}
          </div>
        )
      ) : (
        <svg
          viewBox={DIVIDER_VIEWBOX}
          preserveAspectRatio="none"
          focusable="false"
          style={{
            display: 'block',
            width: '100%',
            height: svgHeight,
            transform: divider.flip ? 'scaleX(-1)' : undefined,
          }}
        >
          {basePaths}
        </svg>
      )}
    </div>
  );
}
