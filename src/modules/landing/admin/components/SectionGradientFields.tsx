import type { LandingTheme } from '../../types';
import { BackgroundGradientFields } from './BackgroundGradientFields';

interface SectionGradientFieldsProps {
  theme: LandingTheme;
  updateTheme: (k: string, v: string) => void;
  base: string;
  color: string;
  hasImage?: boolean;
}

/** Degradado de fondo de una sección leyendo/escribiendo las claves del theme. */
export function SectionGradientFields({ theme, updateTheme, base, color, hasImage }: SectionGradientFieldsProps) {
  const rawAngle = theme[`${base}_gradient_angle`] || '';
  const angle = rawAngle === '' ? 90 : Number(rawAngle);
  const setAngle = (v: number) => updateTheme(`${base}_gradient_angle`, String(Math.min(360, Math.max(0, v))));

  return (
    <BackgroundGradientFields
      enabled={theme[`${base}_gradient_enabled`] === '1'}
      from={theme[`${base}_gradient_from`] || ''}
      mid={theme[`${base}_gradient_mid`] || ''}
      to={theme[`${base}_gradient_to`] || ''}
      angle={Number.isFinite(angle) ? angle : 90}
      fallback={color}
      hasImage={hasImage}
      onChange={patch => {
        if (patch.reset) {
          updateTheme(`${base}_gradient_enabled`, '');
          updateTheme(`${base}_gradient_from`, '');
          updateTheme(`${base}_gradient_mid`, '');
          updateTheme(`${base}_gradient_to`, '');
          updateTheme(`${base}_gradient_angle`, '');
          return;
        }
        if (patch.enabled !== undefined) updateTheme(`${base}_gradient_enabled`, patch.enabled ? '1' : '');
        if (patch.from !== undefined) updateTheme(`${base}_gradient_from`, patch.from);
        if (patch.mid !== undefined) updateTheme(`${base}_gradient_mid`, patch.mid);
        if (patch.to !== undefined) updateTheme(`${base}_gradient_to`, patch.to);
        if (patch.angle !== undefined) setAngle(patch.angle);
      }}
    />
  );
}
