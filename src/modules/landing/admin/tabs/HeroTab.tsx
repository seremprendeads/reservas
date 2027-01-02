import { RotateCcw } from 'lucide-react';
import { Button } from '../../../../components/ui/button';
import type { LandingSections, LandingTheme } from '../../types';
import { HERO_TEMPLATE_LABELS, type HeroData, type HeroTemplate } from '../../sections/hero/types';
import { createDefaultHeroData, migrateHeroData } from '../../sections/hero/types';
import { HeroSelector } from '../components/hero/HeroSelector';
import { HeroForm } from '../components/hero/HeroForm';

interface HeroTabProps {
  sections: LandingSections; updateSection: (k: string, v: unknown) => void;
  triggerUpload: (t: string) => void; uploadingImage: string | null;
  theme: LandingTheme; updateTheme: (k: string, v: string) => void;
  originalHero?: LandingSections['hero'] | null;
  onRestoreOriginal?: () => void;
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'undefined';
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj)
    .filter(key => obj[key] !== undefined)
    .sort()
    .map(key => `${JSON.stringify(key)}:${stableStringify(obj[key])}`)
    .join(',')}}`;
}

function getHeroData(sections: LandingSections): HeroData {
  const h = sections.hero as Record<string, unknown>;
  if (h.hero_template) {
    return h as unknown as HeroData;
  }
  return migrateHeroData(h);
}

export function HeroTab({
  sections,
  updateSection,
  triggerUpload,
  uploadingImage,
  theme,
  updateTheme,
  originalHero,
  onRestoreOriginal,
}: HeroTabProps) {
  const heroData = getHeroData(sections);
  const originalTemplate = originalHero?.hero_template as HeroTemplate | undefined;
  const originalTemplateLabel = originalTemplate && originalTemplate in HERO_TEMPLATE_LABELS
    ? HERO_TEMPLATE_LABELS[originalTemplate]
    : '';
  const hasOriginalChanges = Boolean(
    originalHero
    && onRestoreOriginal
    && stableStringify(heroData) !== stableStringify(originalHero),
  );

  const handleTemplateChange = (template: HeroTemplate) => {
    const newData = createDefaultHeroData(template, {
      background_fixed: heroData.background_fixed,
      background_gradient_enabled: heroData.background_gradient_enabled,
      background_gradient_from_color: heroData.background_gradient_from_color,
      background_gradient_mid_color: heroData.background_gradient_mid_color,
      background_gradient_to_color: heroData.background_gradient_to_color,
      background_gradient_angle: heroData.background_gradient_angle,
      logo_url: heroData.logo_url,
      logo_shape: heroData.logo_shape,
      logo_caption: heroData.logo_caption,
      title: heroData.title,
      subtitle: heroData.subtitle,
      description: heroData.description,
      primary_button_text: heroData.primary_button_text,
      primary_button_url: heroData.primary_button_url,
      secondary_button_text: heroData.secondary_button_text,
      secondary_button_url: heroData.secondary_button_url,
    });
    updateSection('hero', newData);
  };

  const handleDataChange = (data: HeroData) => {
    updateSection('hero', data);
  };

  return (
    <div className="space-y-5">
      <HeroSelector value={heroData.hero_template} onChange={handleTemplateChange} />
      {hasOriginalChanges && (
        <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 space-y-3">
          <div className="space-y-1">
            <p className="text-sm font-medium text-foreground">Volver a la cabecera original</p>
            <p className="text-xs text-muted-foreground">
              {originalTemplateLabel
                ? `La cabecera original traía el estilo "${originalTemplateLabel}".`
                : 'La cabecera original traía otra configuración.'}
              {' '}Podés restaurar el estilo y el contenido original de la cabecera.
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={onRestoreOriginal} className="w-full gap-1.5">
            <RotateCcw className="h-3.5 w-3.5" />
            Volver al original
          </Button>
        </div>
      )}
      <div className="border-t pt-5">
        <HeroForm
          data={heroData}
          onChange={handleDataChange}
          triggerUpload={triggerUpload}
          uploadingImage={uploadingImage}
          theme={theme}
          updateTheme={updateTheme}
        />
      </div>
    </div>
  );
}
