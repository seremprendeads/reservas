import type { CSSProperties } from 'react';
import type { HeroBaseData } from './types';
import type { LandingTheme } from '../../types';

interface HeroLogoCaptionProps {
  data: HeroBaseData;
  theme: LandingTheme;
  bodyStyle: CSSProperties;
  defaultColor: string;
}

export function HeroLogoCaption({ data, theme, bodyStyle, defaultColor }: HeroLogoCaptionProps) {
  const color = data.logo_caption_color || defaultColor;
  return (
    <span
      style={{
        ...bodyStyle,
        color,
        borderColor: `color-mix(in srgb, ${color} 28%, transparent)`,
        backgroundColor: `color-mix(in srgb, ${color} 6%, transparent)`,
        fontSize: data.logo_caption_size ? `${data.logo_caption_size}px` : undefined,
        fontWeight: data.logo_caption_weight || undefined,
        fontStyle: data.logo_caption_italic ? 'italic' : undefined,
        textTransform: (data.logo_caption_transform as CSSProperties['textTransform']) || undefined,
      }}
      className="inline-flex items-center gap-2 px-3 py-[7.2px] rounded-full border text-xs sm:text-sm tracking-wide"
    >
      <span
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: theme.primary_color }}
        aria-hidden="true"
      />
      {data.logo_caption}
    </span>
  );
}
