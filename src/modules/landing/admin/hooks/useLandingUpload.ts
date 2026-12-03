import { useState, useRef, useCallback } from 'react';
import { type Business } from '../../../../lib/supabase';
import { uploadStorageFile } from '../../../../lib/storage-upload';
import { compressImage } from '../../../../lib/image-utils';
import { useImageUpload } from '../../../../hooks/useImageUpload';
import type { LandingSections } from '../../types';
import { normalizeImages } from '../../lib/landing-utils';

interface UseLandingUploadOptions {
  business: Business | null;
  setLogoUrl: (v: string) => void;
  setSections: React.Dispatch<React.SetStateAction<LandingSections>>;
}

interface UseLandingUploadResult {
  uploadingImage: string | null;
  uploadError: string | null;
  clearUploadError: () => void;
  fileInputRef: React.RefObject<HTMLInputElement>;
  handleImageUpload: (e: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
  triggerUpload: (target: string) => void;
}

export function useLandingUpload({ business, setLogoUrl, setSections }: UseLandingUploadOptions): UseLandingUploadResult {
  const [uploadingImage, setUploadingImage] = useState<string | null>(null);
  const [localUploadError, setLocalUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadTargetRef = useRef<string>('');
  const {
    clearError,
  } = useImageUpload({
    bucket: 'branding',
    filePrefix: 'landing',
    compress: (file) => compressImage(file, { maxWidth: 1920, maxHeight: 1080 }),
  });

  const handleImageUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !business?.id) return;
    const target = uploadTargetRef.current;
    if (!target) return;
    setUploadingImage(target);
    setLocalUploadError(null);
    try {
      // Las fotos de perfil de Testimonios no necesitan 1920 px: con 800 px
      // alcanza para el círculo y el archivo queda mucho más liviano.
      const dimensions = target.startsWith('testimonial_image_')
        ? { maxWidth: 800, maxHeight: 800 }
        : { maxWidth: 1920, maxHeight: 1080 };
      const blob = await compressImage(file, dimensions);
      // La carpeta la antepone uploadStorageFile con el business_id de la sesion.
      const publicUrl = await uploadStorageFile(
        'branding',
        `landing-${target}-${Date.now()}.webp`,
        blob,
        'image/webp',
      );

      if (target === 'logo') {
        setLogoUrl(publicUrl);
      } else if (target === 'header_logo') {
        setSections(prev => ({ ...prev, header: { ...prev.header, logo_image_url: publicUrl } }));
      } else if (target === 'hero_image') {
        setSections(prev => ({ ...prev, hero: { ...prev.hero, image_url: publicUrl } }));
      } else if (target === 'hero_presentation') {
        setSections(prev => ({ ...prev, hero: { ...prev.hero, presentation_image_url: publicUrl } }));
      } else if (target === 'hero_logo_image') {
        setSections(prev => ({ ...prev, hero: { ...prev.hero, logo_url: publicUrl } }));
      } else if (target === 'hero_bg_image') {
        setSections(prev => ({ ...prev, hero: { ...prev.hero, background_image: publicUrl } }));
      } else if (target === 'hero_cover_image') {
        setSections(prev => ({ ...prev, hero: { ...prev.hero, cover_image: publicUrl } }));
      } else if (target === 'about_image') {
        setSections(prev => ({ ...prev, about: { ...prev.about, image_url: publicUrl } }));
      } else if (target === 'about_text_image') {
        setSections(prev => ({ ...prev, about_text: { ...prev.about_text, image_url: publicUrl } }));
      } else if (target === 'cta_image') {
        setSections(prev => ({ ...prev, cta: { ...prev.cta, image_url: publicUrl } }));
      } else if (target === 'banner_image') {
        setSections(prev => ({ ...prev, banner: { ...prev.banner, image_url: publicUrl } }));
      } else if (target === 'popup_image') {
        setSections(prev => ({ ...prev, popup: { ...prev.popup, image_url: publicUrl } }));
      } else if (target === 'maintenance_image') {
        setSections(prev => ({ ...prev, maintenance: { ...prev.maintenance, image_url: publicUrl } }));
      } else if (target === 'shop_invite_image') {
        setSections(prev => ({ ...prev, shop_invite: { ...prev.shop_invite, image_url: publicUrl } }));
      } else if (target === 'main_service_image') {
        setSections(prev => ({ ...prev, main_service: { ...prev.main_service, image_url: publicUrl } }));
      } else if (target.endsWith('_background')) {
        const sectionKey = target.slice(0, -'_background'.length);
        setSections(prev => {
          const current = prev[sectionKey as keyof LandingSections];
          if (!current || typeof current !== 'object' || Array.isArray(current)) return prev;
          return {
            ...prev,
            [sectionKey]: { ...(current as Record<string, unknown>), background_image: publicUrl },
          } as LandingSections;
        });
      } else if (target.startsWith('secondary_service_')) {
        const idx = parseInt(target.split('_')[2]);
        setSections(prev => {
          const items = [...prev.secondary_services.items];
          items[idx] = { ...items[idx], image_url: publicUrl };
          return { ...prev, secondary_services: { ...prev.secondary_services, items } };
        });
      } else if (target.startsWith('plan_image_')) {
        const idx = parseInt(target.slice('plan_image_'.length));
        setSections(prev => {
          const items = [...prev.plans.items];
          if (!items[idx]) return prev;
          items[idx] = { ...items[idx], image_url: publicUrl };
          return { ...prev, plans: { ...prev.plans, items } };
        });
      } else if (target.startsWith('testimonial_image_')) {
        const idx = parseInt(target.slice('testimonial_image_'.length));
        setSections(prev => {
          const items = [...prev.testimonials.items];
          if (!items[idx]) return prev;
          items[idx] = { ...items[idx], image_url: publicUrl };
          return { ...prev, testimonials: { ...prev.testimonials, items } };
        });
      } else if (target.startsWith('gallery_')) {
        const idx = parseInt(target.split('_')[1]);
        setSections(prev => {
          const normalized = normalizeImages(prev.gallery.images);
          const newImages = [...normalized];
          newImages[idx] = { url: publicUrl, title: newImages[idx]?.title || '', description: newImages[idx]?.description || '' };
          return { ...prev, gallery: { ...prev.gallery, images: newImages } };
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al subir imagen';
      setLocalUploadError(msg);
      console.error('Upload error:', err);
    } finally {
      setUploadingImage(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }, [business?.id, setLogoUrl, setSections, clearError]);

  const triggerUpload = useCallback((target: string) => {
    uploadTargetRef.current = target;
    setLocalUploadError(null);
    fileInputRef.current?.click();
  }, []);

  return {
    uploadingImage,
    uploadError: localUploadError,
    clearUploadError: () => setLocalUploadError(null),
    fileInputRef,
    handleImageUpload,
    triggerUpload,
  };
}