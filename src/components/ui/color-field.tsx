import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { HexAlphaColorPicker } from 'react-colorful';
import { Check, Copy, Pipette, X } from 'lucide-react';
import { Input } from './input';
import { cn } from '../../lib/utils';
import { keepAlphaFrom, normalizeHexColor } from '../../lib/color';

type EyeDropperCtor = new () => { open: () => Promise<{ sRGBHex: string }> };

function getEyeDropper(): EyeDropperCtor | null {
  if (typeof window === 'undefined') return null;
  return (window as unknown as { EyeDropper?: EyeDropperCtor }).EyeDropper ?? null;
}

const CHECKERBOARD_STYLE: CSSProperties = {
  backgroundColor: '#ffffff',
  backgroundImage:
    'linear-gradient(45deg, #d1d5db 25%, transparent 25%), linear-gradient(-45deg, #d1d5db 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #d1d5db 75%), linear-gradient(-45deg, transparent 75%, #d1d5db 75%)',
  backgroundSize: '8px 8px',
  backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0px',
};

const POPOVER_WIDTH = 252;
const POPOVER_ESTIMATED_HEIGHT = 336;

export interface ColorFieldProps {
  value: string;
  onChange: (value: string) => void;
  fallback?: string;
  placeholder?: string;
  inputReadOnly?: boolean;
  className?: string;
  inputClassName?: string;
  swatchClassName?: string;
  showInput?: boolean;
  ariaLabel?: string;
}

export function ColorField({
  value,
  onChange,
  fallback,
  placeholder,
  inputReadOnly = false,
  className,
  inputClassName,
  swatchClassName,
  showInput = true,
  ariaLabel,
}: ColorFieldProps) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const [copied, setCopied] = useState(false);
  const [supportsEyeDropper] = useState(() => !!getEyeDropper());
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const copyTimer = useRef<number | undefined>(undefined);

  const swatchColor = normalizeHexColor(value) ?? normalizeHexColor(fallback) ?? '#000000';
  const pickerColor = normalizeHexColor(value) ?? normalizeHexColor(fallback) ?? '#000000';
  const copyValue = value || fallback || swatchColor;

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const margin = 8;
    let left = rect.left;
    if (left + POPOVER_WIDTH > window.innerWidth - margin) {
      left = window.innerWidth - POPOVER_WIDTH - margin;
    }
    left = Math.max(margin, left);
    let top = rect.bottom + 6;
    if (top + POPOVER_ESTIMATED_HEIGHT > window.innerHeight - margin && rect.top > POPOVER_ESTIMATED_HEIGHT) {
      top = rect.top - POPOVER_ESTIMATED_HEIGHT - 6;
    }
    top = Math.max(margin, top);
    setPosition({ top, left });
  }, []);

  useLayoutEffect(() => {
    if (open) updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const handleScrollOrResize = () => updatePosition();
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    return () => {
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (popoverRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  useEffect(() => () => window.clearTimeout(copyTimer.current), []);

  const handleCopy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(copyValue);
      } else {
        throw new Error('Clipboard API unavailable');
      }
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = copyValue;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
      } catch {
        // Si el navegador bloquea el portapapeles, el código queda visible para copiarlo a mano.
      }
      document.body.removeChild(textarea);
    }
    setCopied(true);
    window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopied(false), 1600);
  };

  const handleEyeDropper = async () => {
    const eyeDropper = getEyeDropper();
    if (!eyeDropper) return;
    try {
      const result = await new eyeDropper().open();
      onChange(keepAlphaFrom(result.sRGBHex, pickerColor));
    } catch {
      // El usuario canceló el cuentagotas.
    }
  };

  const hexInput = (
    <Input
      type="text"
      value={value}
      readOnly={inputReadOnly}
      onChange={event => onChange(event.target.value)}
      placeholder={placeholder ?? fallback}
      className={cn('font-mono', inputClassName)}
      aria-label={ariaLabel}
    />
  );

  return (
    <div className={cn('flex items-center gap-2', className)}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(current => !current)}
        aria-label={ariaLabel ? `Elegir ${ariaLabel}` : 'Elegir color'}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={cn(
          'relative shrink-0 overflow-hidden rounded-lg border border-input p-0.5 shadow-sm transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
          swatchClassName ?? 'h-8 w-8',
        )}
        style={CHECKERBOARD_STYLE}
      >
        <span className="block h-full w-full rounded-[inherit]" style={{ backgroundColor: swatchColor }} />
      </button>
      {showInput && hexInput}
      {open && createPortal(
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="Selector de color"
          className="fixed z-[10000] w-[252px] rounded-2xl border border-border bg-popover p-3 text-popover-foreground shadow-2xl"
          style={{ top: position.top, left: position.left }}
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-foreground">Elegir color</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label="Cerrar selector de color"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <HexAlphaColorPicker
            color={pickerColor}
            onChange={hex => onChange(hex)}
            style={{ width: '100%', height: 210 }}
          />
          <div className="mt-3 flex items-center gap-1.5">
            <Input
              type="text"
              value={value}
              readOnly={inputReadOnly}
              onFocus={event => event.currentTarget.select()}
              onChange={event => onChange(event.target.value)}
              placeholder={placeholder ?? fallback}
              className="h-8 min-w-0 flex-1 rounded-lg px-2 py-1 font-mono text-[11px]"
              aria-label="Código de color"
            />
            <button
              type="button"
              onClick={handleCopy}
              title="Copiar código"
              aria-label="Copiar código de color"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-input bg-background text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-primary" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
            {supportsEyeDropper && (
              <button
                type="button"
                onClick={handleEyeDropper}
                title="Tomar color de la pantalla"
                aria-label="Tomar color de la pantalla"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-input bg-background text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <Pipette className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
