import { useState, useEffect, useCallback, useRef } from 'react';
import {
  User, Link as LinkIcon, Palette, BarChart3, QrCode, Plus, Trash2,
  GripVertical, ExternalLink, Copy, Check, Loader2, Eye, EyeOff,
  Download, Upload, X, RotateCcw, AlertTriangle, Gift, Share2,
} from 'lucide-react';
import QRCode from 'qrcode';
import { supabase } from '../../../lib/supabase';
import { uploadStorageFile } from '../../../lib/storage-upload';
import { useBusiness } from '../../../contexts/BusinessContext';
import { BioProfile, BioLink, BioStats, BioTextStyles, DEFAULT_PROMO_LABEL, isPromoIcon, promoLabelFromIcon, promoIconForLabel } from '../types';
import { BIO_BUTTON_STYLES, BIO_BG_PRESETS } from '../config';
import { authInvoke } from '../../../pages/admin/helpers';
import { PLAN_CARDS, linkDePlan } from '../../subscription/lib/plans';
import { ImagePositionField } from '../../landing/admin/components/ImagePositionField';
import { BioTextStyleFields } from './components/BioTextStyleFields';
import { getBioTextStyle } from '../text-styles';
import { allThemes } from '../../../themes';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { ColorField } from '../../../components/ui/color-field';
import { opaqueHex } from '../../../lib/color';
import { Card, CardContent } from '../../../components/ui/card';
import { Separator } from '../../../components/ui/separator';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '../../../components/ui/dialog';

type Tab = 'profile' | 'links' | 'promos' | 'appearance' | 'stats' | 'qr';

const ICON_MAP: Record<string, string> = {};
const BIO_PRO_LINK = linkDePlan(PLAN_CARDS.find(p => p.key === 'bio_pro') ?? PLAN_CARDS[0]);

function getButtonRadius(style: string) {
  if (style === 'pill') return 'rounded-full';
  if (style === 'square') return 'rounded-sm';
  return 'rounded-xl';
}

function SocialIcon({ name }: { name: string }) {
  const cls = 'w-5 h-5';
  const svgBase = `fill-current ${cls}`;
  switch (name) {
    case 'instagram':
      return <svg viewBox="0 0 24 24" className={svgBase}><path d="M12 2.163c3.204 0 3.584.012 4.85.07 1.17.054 1.805.249 2.228.415.56.217.96.477 1.382.896.419.42.679.819.896 1.381.164.422.36 1.057.413 2.227.058 1.266.07 1.646.07 4.85s-.012 3.584-.07 4.85c-.054 1.17-.249 1.805-.413 2.227-.217.56-.477.96-.896 1.382-.42.419-.822.679-1.382.896-.422.164-1.057.36-2.227.413-1.266.058-1.646.07-4.85.07s-3.584-.012-4.85-.07c-1.17-.054-1.805-.249-2.227-.413a3.73 3.73 0 01-1.382-.896 3.73 3.73 0 01-.896-1.382c-.164-.422-.36-1.057-.413-2.227C2.175 15.584 2.163 15.204 2.163 12s.012-3.584.07-4.85c.054-1.17.249-1.805.413-2.227a3.73 3.73 0 01.896-1.382A3.73 3.73 0 014.93 2.74c.422-.164 1.057-.36 2.227-.413C8.414 2.175 8.794 2.163 12 2.163zM12 0C8.741 0 8.333.014 7.053.072 5.775.13 4.902.333 4.14.63a5.87 5.87 0 00-2.126 1.384A5.87 5.87 0 00.63 4.14C.333 4.902.13 5.775.072 7.053.014 8.333 0 8.741 0 12s.014 3.668.072 4.948c.058 1.277.261 2.15.558 2.913.306.748.726 1.376 1.384 2.126a5.87 5.87 0 002.126 1.384c.764.297 1.636.5 2.913.558C8.333 23.986 8.741 24 12 24s3.668-.014 4.948-.072c1.277-.058 2.15-.261 2.913-.558a5.87 5.87 0 002.126-1.384 5.87 5.87 0 001.384-2.126c.297-.764.5-1.636.558-2.913C23.986 15.668 24 15.259 24 12s-.014-3.668-.072-4.948c-.058-1.277-.261-2.15-.558-2.913a5.87 5.87 0 00-1.384-2.126A5.87 5.87 0 0019.86.63C19.098.333 18.225.13 16.947.072 15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm7.846-10.405a1.44 1.44 0 11-2.88 0 1.44 1.44 0 012.88 0z"/></svg>;
    case 'tiktok':
      return <svg viewBox="0 0 24 24" className={svgBase}><path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 00-.79-.05A6.34 6.34 0 003.15 15.2a6.34 6.34 0 0010.86 4.46v-7.14a8.16 8.16 0 005.58 2.18V11.2a4.85 4.85 0 01-5.58-2.77V2h5.58v4.69z"/></svg>;
    case 'facebook':
      return <svg viewBox="0 0 24 24" className={svgBase}><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>;
    case 'youtube':
      return <svg viewBox="0 0 24 24" className={svgBase}><path d="M23.498 6.186a3.016 3.016 0 00-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 00.502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 002.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 002.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>;
    case 'twitter':
      return <svg viewBox="0 0 24 24" className={svgBase}><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>;
    case 'linkedin':
      return <svg viewBox="0 0 24 24" className={svgBase}><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>;
    default:
      return null;
  }
}

export function BioAdmin({ adminEmail }: { adminEmail: string }) {
  const { business } = useBusiness();
  const trialActive = !!business?.is_trial && (!business.trial_ends_at || new Date(business.trial_ends_at) > new Date());
  const isPro = trialActive || (!business?.is_trial && !!business?.plan && business.plan !== 'free');
  const [tab, setTab] = useState<Tab>('profile');
  const [profile, setProfile] = useState<BioProfile | null>(null);
  const previewTextStyles = isPro ? profile?.text_styles : null;
  const displayBgType = isPro ? profile?.bg_type : (profile?.bg_type === 'image' ? 'solid' : profile?.bg_type);
  const [links, setLinks] = useState<BioLink[]>([]);
  const activeLinkCount = links.filter(l => !isPromoIcon(l.icon) && l.is_active).length;
  const [stats, setStats] = useState<BioStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [showAddLink, setShowAddLink] = useState(false);
  const [showLinkLimit, setShowLinkLimit] = useState(false);
  const [editingLink, setEditingLink] = useState<BioLink | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [bioThemeId, setBioThemeId] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [promoImage, setPromoImage] = useState('');
  const [promoLabel, setPromoLabel] = useState(DEFAULT_PROMO_LABEL);
  const [promoEnabled, setPromoEnabled] = useState(false);
  const [promoSaving, setPromoSaving] = useState(false);
  const [promoSaved, setPromoSaved] = useState(false);
  const [promoCopied, setPromoCopied] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const bgInputRef = useRef<HTMLInputElement>(null);
  const promoInputRef = useRef<HTMLInputElement>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const errorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const profileRef = useRef<BioProfile | null>(null);

  const loadProfile = useCallback(async () => {
    if (!business?.id) return;
    const { data } = await supabase.from('public_bio_profiles').select('*').eq('business_id', business.id).maybeSingle();
    if (data) {
      setProfile(data);
      profileRef.current = data;
      const { data: linkData } = await supabase.from('bio_links').select('*').eq('profile_id', data.id).order('sort_order');
      if (linkData) setLinks(linkData);
    } else {
      const { data: result, error } = await authInvoke('admin-update-bio', {
        action: 'create_profile',
        profile: { slug: business.slug, name: '' },
      });
      if (!error && result?.profile) {
        setProfile(result.profile);
        profileRef.current = result.profile;
      }
    }
    setLoading(false);
  }, [adminEmail, business?.id, business?.slug]);

  useEffect(() => { loadProfile(); }, [loadProfile]);

  const promoLink = links.find(l => isPromoIcon(l.icon)) || null;
  const promoLinkId = promoLink?.id;
  const promoLinkTitle = promoLink?.title;
  const promoLinkUrl = promoLink?.url;
  const promoLinkColor = promoLink?.color;
  const promoLinkIcon = promoLink?.icon;

  useEffect(() => {
    if (!promoLinkId) {
      setPromoCode('');
      setPromoImage('');
      setPromoLabel(DEFAULT_PROMO_LABEL);
      setPromoEnabled(false);
      return;
    }
    setPromoCode(promoLinkTitle || '');
    setPromoImage(promoLinkUrl || '');
    setPromoLabel(promoLabelFromIcon(promoLinkIcon));
    setPromoEnabled(promoLinkColor !== 'off');
  }, [promoLinkId, promoLinkTitle, promoLinkUrl, promoLinkColor, promoLinkIcon]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  const ensureProfile = async (): Promise<BioProfile> => {
    if (profile) return profile;
    if (!business?.id) return null!;
    const { data: result, error } = await authInvoke('admin-update-bio', {
      action: 'create_profile',
      profile: { slug: business.slug, name: '' },
    });
    if (!error && result?.profile) { setProfile(result.profile); profileRef.current = result.profile; }
    return result?.profile!;
  };

  const draftRef = useRef<Partial<BioProfile>>({});

  const handleFieldChange = (key: keyof BioProfile, value: string | boolean | number | null | BioTextStyles) => {
    (draftRef.current as Record<string, unknown>)[key] = value;
    setProfile(prev => {
      if (!prev) {
        const base: BioProfile = {
          id: '', business_id: business?.id || '', admin_email: adminEmail, slug: business?.slug || '',
          name: '', description: '', avatar_url: null, city: null, whatsapp: null,
          email: null, website: null, social_instagram: null, social_tiktok: null,
          social_facebook: null, social_youtube: null, social_twitter: null, social_linkedin: null,
          social_icon_color: null,
          primary_color: '#059669', title_color: null, description_color: null, text_styles: {},
          bg_type: 'solid', bg_solid_color: '#ffffff',
          bg_gradient_from: '#f0fdf4', bg_gradient_to: '#dcfce7', bg_image_url: null,
          bg_position: '50% 50%', bg_opacity: 0, bg_overlay_color: '#000000',
          button_style: 'rounded', button_shadow: true, is_active: true,
          created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
        };
        const next = { ...base, [key]: value } as BioProfile;
        profileRef.current = next;
        return next;
      }
      const next = { ...prev, [key]: value } as BioProfile;
      profileRef.current = next;
      return next;
    });
  };

  // Muestra un aviso de error y lo oculta solo a los 6 segundos.
  const mostrarError = (msg: string) => {
    setSaveError(msg);
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    errorTimerRef.current = setTimeout(() => setSaveError(null), 6000);
  };

  // admin-update-bio devuelve HTTP 200 con { success: false, error } cuando algo falla,
  // porque supabase.functions.invoke manda toda respuesta no-2xx a `error` y deja
  // `data` en undefined — el mensaje nunca llegaría al cliente.
  // Las respuestas OK NO siempre traen el campo `success` (jsonSuccess({ link }) devuelve
  // solo { link }), por eso se compara contra false explícitamente y nunca con !result.success.
  const falloDe = (
    result: { success?: boolean; error?: string } | null | undefined,
    error: unknown
  ): string | null => {
    if (result?.success === false) return result.error || 'No se pudo guardar.';
    if (error) return 'No se pudo guardar. Revisá tu conexión e intentá de nuevo.';
    return null;
  };

  const saveDraft = async () => {
    const fields = { ...draftRef.current };
    draftRef.current = {};
    const p = profileRef.current;
    if (!p) return;
    const toSave = Object.keys(fields).length > 0 ? {
      slug: p.slug, name: p.name, description: p.description, primary_color: p.primary_color,
      title_color: p.title_color, description_color: p.description_color, text_styles: p.text_styles || {},
      bg_type: p.bg_type, bg_solid_color: p.bg_solid_color, bg_gradient_from: p.bg_gradient_from,
      bg_gradient_to: p.bg_gradient_to, bg_image_url: p.bg_image_url, bg_position: p.bg_position || '50% 50%', bg_opacity: p.bg_opacity, bg_overlay_color: p.bg_overlay_color,
      button_style: p.button_style, button_shadow: p.button_shadow, avatar_url: p.avatar_url,
      whatsapp: p.whatsapp, email: p.email, website: p.website, city: p.city,
      social_instagram: p.social_instagram, social_tiktok: p.social_tiktok, social_youtube: p.social_youtube,
      social_facebook: p.social_facebook, social_twitter: p.social_twitter,
      social_linkedin: p.social_linkedin, social_icon_color: p.social_icon_color,
      ...fields,
    } : {
      slug: p.slug, name: p.name, description: p.description, primary_color: p.primary_color,
      title_color: p.title_color, description_color: p.description_color, text_styles: p.text_styles || {},
      bg_type: p.bg_type, bg_solid_color: p.bg_solid_color, bg_gradient_from: p.bg_gradient_from,
      bg_gradient_to: p.bg_gradient_to, bg_image_url: p.bg_image_url, bg_position: p.bg_position || '50% 50%', bg_opacity: p.bg_opacity, bg_overlay_color: p.bg_overlay_color,
      button_style: p.button_style, button_shadow: p.button_shadow, avatar_url: p.avatar_url,
      whatsapp: p.whatsapp, email: p.email, website: p.website, city: p.city,
      social_instagram: p.social_instagram, social_tiktok: p.social_tiktok, social_youtube: p.social_youtube,
      social_facebook: p.social_facebook, social_twitter: p.social_twitter,
      social_linkedin: p.social_linkedin, social_icon_color: p.social_icon_color,
    };
    setSaving(true);
    try {
      if (p.id) {
        const { data: result, error } = await authInvoke('admin-update-bio', { action: 'save_profile', profile: toSave });
        const fallo = falloDe(result, error);
        if (fallo) {
          mostrarError(fallo);
          return;
        }
      } else {
        const { data: result, error } = await authInvoke('admin-update-bio', {
          action: 'create_profile',
          profile: { ...toSave, name: p.name },
        });
        const fallo = falloDe(result, error);
        if (fallo) {
          mostrarError(fallo);
          return;
        }
        if (result?.profile) {
          profileRef.current = result.profile;
          setProfile(result.profile);
        }
      }
      if (p.id) {
        const { data: fresh } = await supabase.from('public_bio_profiles').select('*').eq('business_id', business?.id).maybeSingle();
        if (fresh) {
          profileRef.current = fresh;
          setProfile(fresh);
        }
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  const debouncedSave = () => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(saveDraft, 800);
  };

  const uploadLogo = async (file: File) => {
    if (!file.type.startsWith('image/')) return;
    setUploading(true);
    try {
      let blob: Blob = file;
      if (file.size > 200 * 1024 && file.type !== 'image/gif') {
        blob = await new Promise<Blob>((resolve, reject) => {
          const img = new Image();
          const url = URL.createObjectURL(file);
          img.onload = () => {
            URL.revokeObjectURL(url);
            const canvas = document.createElement('canvas');
            const maxS = 400;
            let w = img.width, h = img.height;
            if (w > maxS) { h = h * maxS / w; w = maxS; }
            if (h > maxS) { w = w * maxS / h; h = maxS; }
            canvas.width = Math.round(w);
            canvas.height = Math.round(h);
            canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
            const fmt = canvas.toDataURL('image/webp').startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg';
            canvas.toBlob(b => b ? resolve(b) : reject(new Error('Compresión fallida')), fmt, 0.8);
          };
          img.onerror = () => reject(new Error('Error al leer imagen'));
          img.src = url;
        });
      }
      const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
      // La carpeta la antepone uploadStorageFile con el business_id de la sesion.
      const publicUrl = await uploadStorageFile(
        'branding',
        `bio-avatar-${adminEmail.replace(/[^a-zA-Z0-9]/g, '_')}-${Date.now()}.${ext}`,
        blob,
        blob.type === 'image/webp' ? 'image/webp' : 'image/jpeg',
      );
      handleFieldChange('avatar_url', publicUrl);
      saveDraft();
    } catch (err) {
      console.error('Logo upload error:', err);
    } finally {
      if (logoInputRef.current) logoInputRef.current.value = '';
      setUploading(false);
    }
  };

  const uploadBgImage = async (file: File) => {
    if (!file.type.startsWith('image/')) return;
    setUploading(true);
    try {
      let blob: Blob = file;
      if (file.size > 500 * 1024 && file.type !== 'image/gif') {
        blob = await new Promise<Blob>((resolve, reject) => {
          const img = new Image();
          const url = URL.createObjectURL(file);
          img.onload = () => {
            URL.revokeObjectURL(url);
            const canvas = document.createElement('canvas');
            const maxW = 1920, maxH = 1280;
            let w = img.width, h = img.height;
            if (w > maxW) { h = h * maxW / w; w = maxW; }
            if (h > maxH) { w = w * maxH / h; h = maxH; }
            canvas.width = Math.round(w);
            canvas.height = Math.round(h);
            canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
            const fmt = canvas.toDataURL('image/webp').startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg';
            canvas.toBlob(b => b ? resolve(b) : reject(new Error('Compresión fallida')), fmt, 0.8);
          };
          img.onerror = () => reject(new Error('Error al leer imagen'));
          img.src = url;
        });
      }
      const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
      const publicUrl = await uploadStorageFile(
        'branding',
        `bio-bg-${adminEmail.replace(/[^a-zA-Z0-9]/g, '_')}-${Date.now()}.${ext}`,
        blob,
        blob.type === 'image/webp' ? 'image/webp' : 'image/jpeg',
      );
      handleFieldChange('bg_image_url', publicUrl);
      handleFieldChange('bg_position', '50% 50%');
      saveDraft();
    } catch (err) {
      console.error('BG upload error:', err);
    } finally {
      if (bgInputRef.current) bgInputRef.current.value = '';
      setUploading(false);
    }
  };

  const uploadPromoImage = async (file: File) => {
    if (!file.type.startsWith('image/')) return;
    setUploading(true);
    try {
      let blob: Blob = file;
      if (file.size > 500 * 1024 && file.type !== 'image/gif') {
        blob = await new Promise<Blob>((resolve, reject) => {
          const img = new Image();
          const url = URL.createObjectURL(file);
          img.onload = () => {
            URL.revokeObjectURL(url);
            const canvas = document.createElement('canvas');
            const maxW = 1200, maxH = 1600;
            let w = img.width, h = img.height;
            if (w > maxW) { h = h * maxW / w; w = maxW; }
            if (h > maxH) { w = w * maxH / h; h = maxH; }
            canvas.width = Math.round(w);
            canvas.height = Math.round(h);
            canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
            const fmt = canvas.toDataURL('image/webp').startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg';
            canvas.toBlob(b => b ? resolve(b) : reject(new Error('Compresión fallida')), fmt, 0.85);
          };
          img.onerror = () => reject(new Error('Error al leer imagen'));
          img.src = url;
        });
      }
      const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
      const publicUrl = await uploadStorageFile(
        'branding',
        `bio-promo-${adminEmail.replace(/[^a-zA-Z0-9]/g, '_')}-${Date.now()}.${ext}`,
        blob,
        blob.type === 'image/webp' ? 'image/webp' : 'image/jpeg',
      );
      setPromoImage(publicUrl);
    } catch (err) {
      console.error('Promo upload error:', err);
      mostrarError('No se pudo subir la imagen de la promoción. Intentá de nuevo.');
    } finally {
      if (promoInputRef.current) promoInputRef.current.value = '';
      setUploading(false);
    }
  };

  const loadStats = useCallback(async () => {
    if (!profile) return;
    // H4 (auditoria RLS): no hay SELECT anonimo en bio_stats; las estadisticas
    // del propio perfil salen de la Edge Function autenticada (service_role).
    const { data: result } = await authInvoke('admin-get-bio-stats');
    const allStats = (result as { stats?: Array<Record<string, unknown>> } | undefined)?.stats;
    if (!allStats) return;

    const visits = allStats.filter((s: Record<string, unknown>) => s.event_type === 'visit').length;
    const clicks = allStats.filter((s: Record<string, unknown>) => s.event_type === 'click').length;

    const byLink: Record<string, { title: string; count: number }> = {};
    for (const s of allStats.filter((s: Record<string, unknown>) => s.event_type === 'click' && s.link_id)) {
      const link = links.find(l => l.id === s.link_id);
      const title = link?.title || 'N/A';
      if (!byLink[s.link_id as string]) byLink[s.link_id as string] = { title, count: 0 };
      byLink[s.link_id as string].count++;
    }
    const clicksByLink = Object.entries(byLink).map(([link_id, v]) => ({ link_id, ...v })).sort((a, b) => b.count - a.count);

    const daily: Record<string, number> = {};
    for (const s of allStats.filter((s: Record<string, unknown>) => s.event_type === 'click')) {
      const d = (s.created_at as string).slice(0, 10);
      daily[d] = (daily[d] || 0) + 1;
    }
    const dailyClicks = Object.entries(daily).map(([date, count]) => ({ date, count })).sort((a, b) => a.date.localeCompare(b.date));

    setStats({
      totalVisits: visits,
      totalClicks: clicks,
      clicksByLink,
      dailyClicks,
      topLink: clicksByLink[0]?.title || '-',
    });
  }, [profile, links]);

  useEffect(() => { if (tab === 'stats') loadStats(); }, [tab, loadStats]);

  const publicUrl = `${window.location.origin}/bio/${business?.slug || '...'}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = publicUrl;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const shareLink = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: profile?.name || 'Mi Bio', text: 'Visitá mi bio', url: publicUrl });
        return;
      } catch {
        return;
      }
    }
    void copyLink();
  };

  const handleDragStart = (id: string) => setDragId(id);
  const handleDragOver = (e: React.DragEvent) => e.preventDefault();
  const handleDrop = async (targetId: string) => {
    if (!dragId || dragId === targetId) return;
    const items = [...links];
    const fromIdx = items.findIndex(l => l.id === dragId);
    const toIdx = items.findIndex(l => l.id === targetId);
    const [moved] = items.splice(fromIdx, 1);
    items.splice(toIdx, 0, moved);
    setLinks(items);
    setDragId(null);
    await authInvoke('admin-update-bio', { action: 'reorder_links', links: items.map((l, i) => ({ id: l.id, title: l.title, url: l.url, sort_order: i, is_active: l.is_active })) });
  };

  const addLink = async (title: string, url: string, icon: string) => {
    if (!isPro && activeLinkCount >= 3) {
      setShowAddLink(false);
      setShowLinkLimit(true);
      return;
    }
    const p = await ensureProfile();
    const { data: result, error } = await authInvoke('admin-update-bio', {
      action: 'add_link',
      link: { profile_id: p.id, title, url, icon, sort_order: links.length },
    });
    const fallo = falloDe(result, error);
    if (fallo) {
      mostrarError(fallo);
      return; // el diálogo queda abierto para que no se pierda lo escrito
    }
    if (result?.link) setLinks(prev => [...prev, result.link]);
    setShowAddLink(false);
  };

  const updateLink = async (id: string, fields: Partial<BioLink>) => {
    const { data: result, error } = await authInvoke('admin-update-bio', { action: 'update_link', linkId: id, link: fields });
    const fallo = falloDe(result, error);
    if (fallo) {
      mostrarError(fallo);
      return;
    }
    setLinks(prev => prev.map(l => l.id === id ? { ...l, ...fields } : l));
    setEditingLink(null);
  };

  const removeLink = async (id: string): Promise<boolean> => {
    const { data: result, error } = await authInvoke('admin-update-bio', { action: 'delete_link', linkId: id });
    const fallo = falloDe(result, error);
    if (fallo) {
      mostrarError(fallo);
      return false;
    }
    setLinks(prev => prev.filter(l => l.id !== id));
    return true;
  };

  const toggleLink = async (id: string, isActive: boolean) => {
    if (!isPro && isActive && activeLinkCount >= 3) {
      setShowLinkLimit(true);
      return;
    }
    const { data: result, error } = await authInvoke('admin-update-bio', { action: 'update_link', linkId: id, link: { is_active: isActive } });
    const fallo = falloDe(result, error);
    if (fallo) {
      // No se toca la lista: el enlace queda como estaba y el aviso explica por qué.
      mostrarError(fallo);
      return;
    }
    setLinks(prev => prev.map(l => l.id === id ? { ...l, is_active: isActive } : l));
  };

  const persistPromo = async (next: { label: string; code: string; image: string; enabled: boolean }) => {
    const code = next.code.trim();
    const image = next.image.trim();
    if (next.enabled && (!code || !image)) {
      mostrarError('Completá el código y subí la imagen para activar la promoción.');
      return false;
    }
    setPromoSaving(true);
    setPromoSaved(false);
    try {
      const existing = links.find(l => isPromoIcon(l.icon));
      const fields = {
        title: code,
        url: image,
        icon: promoIconForLabel(next.label),
        color: next.enabled ? 'on' : 'off',
        is_active: true,
      };
      if (existing) {
        const { data: result, error } = await authInvoke('admin-update-bio', {
          action: 'update_link',
          linkId: existing.id,
          link: fields,
        });
        const fallo = falloDe(result, error);
        if (fallo) {
          mostrarError(fallo);
          return false;
        }
        setLinks(prev => prev.map(l => l.id === existing.id ? { ...l, ...fields } : l));
      } else {
        await ensureProfile();
        const { data: result, error } = await authInvoke('admin-update-bio', {
          action: 'add_link',
          link: { ...fields, sort_order: links.length },
        });
        const fallo = falloDe(result, error);
        if (fallo) {
          mostrarError(fallo);
          return false;
        }
        if (result?.link) setLinks(prev => [...prev, result.link]);
      }
      setPromoSaved(true);
      setTimeout(() => setPromoSaved(false), 2000);
      return true;
    } finally {
      setPromoSaving(false);
    }
  };

  const savePromo = () => persistPromo({ label: promoLabel, code: promoCode, image: promoImage, enabled: promoEnabled });

  const deletePromo = async () => {
    if (!promoLink) return;
    const ok = await removeLink(promoLink.id);
    if (!ok) return;
    setPromoCode('');
    setPromoImage('');
    setPromoLabel(DEFAULT_PROMO_LABEL);
    setPromoEnabled(false);
  };

  const copyPromoCode = async () => {
    if (!promoCode.trim()) return;
    try {
      await navigator.clipboard.writeText(promoCode.trim());
      setPromoCopied(true);
      setTimeout(() => setPromoCopied(false), 2000);
    } catch {
      mostrarError('No se pudo copiar el código.');
    }
  };

  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="w-6 h-6 animate-spin" /></div>;

  const regularLinks = links.filter(l => !isPromoIcon(l.icon));

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'profile', label: 'Perfil', icon: <User className="w-4 h-4" /> },
    { id: 'links', label: 'Enlaces', icon: <LinkIcon className="w-4 h-4" /> },
    { id: 'promos', label: 'Promos', icon: <Gift className="w-4 h-4" /> },
    { id: 'appearance', label: 'Apariencia', icon: <Palette className="w-4 h-4" /> },
    { id: 'stats', label: 'Estadísticas', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'qr', label: 'QR', icon: <QrCode className="w-4 h-4" /> },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Aviso de error: se muestra sobre todo el panel y se va solo a los 6 segundos */}
      {saveError && (
        <div className="fixed bottom-6 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2">
          <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 shadow-lg dark:border-amber-800/40 dark:bg-amber-950">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <p className="flex-1 text-sm leading-relaxed text-amber-900 dark:text-amber-100">{saveError}</p>
            <button
              type="button"
              onClick={() => setSaveError(null)}
              aria-label="Cerrar aviso"
              className="shrink-0 rounded-md p-1 text-amber-700 transition-colors hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Mi Bio</h2>
          <p className="text-sm text-muted-foreground">Tu página de enlaces personalizada</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={copyLink} className="gap-1.5">
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copiado' : 'Copiar enlace'}
          </Button>
          <a href={publicUrl} target="_blank" rel="noopener noreferrer">
            <Button variant="outline" size="sm" className="gap-1.5"><ExternalLink className="w-3.5 h-3.5" />Ver Bio</Button>
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Left: Editor */}
        <div className="lg:col-span-3 min-w-0 space-y-4">
          {/* Tabs */}
          <div className="flex flex-wrap gap-1 bg-muted/50 p-1 rounded-xl">
            {tabs.map(t => (
              <button key={t.id} onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg transition-all flex-1 basis-0 min-w-fit justify-center whitespace-nowrap cursor-pointer select-none ${
                  tab === t.id ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
                }`}>
                {t.icon}<span className="hidden sm:inline">{t.label}</span>
              </button>
            ))}
          </div>

          {/* Profile Tab */}
          {tab === 'profile' && (
            <Card className="border-border/50">
              <CardContent className="p-6 space-y-5">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Logo / Avatar</label>
                  <input ref={logoInputRef} type="file" accept="image/*" className="hidden"
                    onChange={e => { const f = e.target.files?.[0]; if (f) uploadLogo(f); }} />
                  <div className="flex items-center gap-3">
                    {profile?.avatar_url ? (
                      <div className="relative group">
                        <img src={profile.avatar_url} alt="Logo" className="w-16 h-16 rounded-full object-cover border" />
                        <button onClick={() => logoInputRef.current?.click()} disabled={uploading}
                          className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity">
                          {uploading ? <Loader2 className="w-4 h-4 animate-spin text-white" /> : <Upload className="w-4 h-4 text-white" />}
                        </button>
                      </div>
                    ) : (
                      <button onClick={() => logoInputRef.current?.click()} disabled={uploading}
                        className="w-16 h-16 rounded-full border-2 border-dashed border-muted-foreground/25 flex items-center justify-center hover:border-primary/50 transition-colors">
                        {uploading ? <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /> : <Upload className="w-5 h-5 text-muted-foreground" />}
                      </button>
                    )}
                    <div className="text-xs text-muted-foreground">
                      <p>Subí el logo de tu negocio</p>
                      <p>JPG, PNG o WebP (máx 2MB)</p>
                      {profile?.avatar_url && (
                        <button onClick={() => { handleFieldChange('avatar_url', null); saveDraft(); }}
                          className="text-destructive hover:underline mt-1">Eliminar</button>
                      )}
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Nombre</label>
                  <Input defaultValue={profile?.name || ''} key={profile?.id || 'new-name'}
                    onChange={e => handleFieldChange('name', e.target.value)} onBlur={saveDraft}
                    placeholder="Nombre de tu negocio" />
                  <p className="text-xs text-muted-foreground">Es el título que aparece arriba en tu bio</p>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Descripción</label>
                  <textarea defaultValue={profile?.description || ''} key={profile?.id || 'new-desc'}
                    onChange={e => handleFieldChange('description', e.target.value)} onBlur={saveDraft}
                    rows={2} placeholder="Tu descripción corta..."
                    className="flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Ciudad</label>
                  <Input defaultValue={profile?.city || ''} key={profile?.id || 'new-city'}
                    onChange={e => handleFieldChange('city', e.target.value || null)} onBlur={saveDraft}
                    placeholder="Buenos Aires" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">WhatsApp</label>
                    <Input defaultValue={profile?.whatsapp || ''} key={profile?.id || 'new-wa'}
                      onChange={e => handleFieldChange('whatsapp', e.target.value || null)} onBlur={saveDraft}
                      placeholder="+54 9 11 1234-5678" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Email</label>
                    <Input defaultValue={profile?.email || ''} key={profile?.id || 'new-email'}
                      onChange={e => handleFieldChange('email', e.target.value || null)} onBlur={saveDraft}
                      placeholder="info@spa.com" />
                  </div>
                </div>
                <div className="h-px bg-border/50" />
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Redes sociales</p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Instagram</label>
                    <Input defaultValue={profile?.social_instagram || ''} key={profile?.id || 'new-ig'}
                      onChange={e => handleFieldChange('social_instagram', e.target.value || null)} onBlur={saveDraft}
                      placeholder="https://instagram.com/..." />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">TikTok</label>
                    <Input defaultValue={profile?.social_tiktok || ''} key={profile?.id || 'new-tt'}
                      onChange={e => handleFieldChange('social_tiktok', e.target.value || null)} onBlur={saveDraft}
                      placeholder="https://tiktok.com/..." />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Facebook</label>
                    <Input defaultValue={profile?.social_facebook || ''} key={profile?.id || 'new-fb'}
                      onChange={e => handleFieldChange('social_facebook', e.target.value || null)} onBlur={saveDraft}
                      placeholder="https://facebook.com/..." />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">YouTube</label>
                    <Input defaultValue={profile?.social_youtube || ''} key={profile?.id || 'new-yt'}
                      onChange={e => handleFieldChange('social_youtube', e.target.value || null)} onBlur={saveDraft}
                      placeholder="https://youtube.com/..." />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Twitter / X</label>
                    <Input defaultValue={profile?.social_twitter || ''} key={profile?.id || 'new-tw'}
                      onChange={e => handleFieldChange('social_twitter', e.target.value || null)} onBlur={saveDraft}
                      placeholder="https://x.com/..." />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">LinkedIn</label>
                    <Input defaultValue={profile?.social_linkedin || ''} key={profile?.id || 'new-li'}
                      onChange={e => handleFieldChange('social_linkedin', e.target.value || null)} onBlur={saveDraft}
                      placeholder="https://linkedin.com/..." />
                  </div>
                </div>
                <div className="h-px bg-border/50" />
                <Button onClick={saveDraft} disabled={saving} className="w-full gap-1.5">
                  {saving ? <><Loader2 className="w-4 h-4 animate-spin" />Guardando...</>
                    : saved ? <><Check className="w-4 h-4" />Guardado</>
                    : 'Guardar cambios'}
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Links Tab */}
          {tab === 'links' && (
            <Card className="border-border/50">
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">Enlaces ({regularLinks.length})</p>
                  <Button size="sm" onClick={() => {
                    if (!isPro && activeLinkCount >= 3) { setShowLinkLimit(true); return; }
                    setShowAddLink(true);
                  }} className="gap-1"><Plus className="w-3.5 h-3.5" />Agregar</Button>
                </div>
                {regularLinks.length === 0 ? (
                  <div className="py-10 text-center">
                    <LinkIcon className="w-8 h-8 mx-auto mb-2 text-muted-foreground/30" />
                    <p className="text-sm text-muted-foreground">Agregá tu primer enlace</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {regularLinks.map(link => (
                      <div key={link.id}
                        draggable
                        onDragStart={() => handleDragStart(link.id)}
                        onDragOver={handleDragOver}
                        onDrop={() => handleDrop(link.id)}
                        className={`flex items-center gap-3 p-3 rounded-xl border transition-all cursor-grab active:cursor-grabbing ${
                          link.is_active ? 'border-border/50 bg-card' : 'border-border/30 bg-muted/30 opacity-60'
                        } ${dragId === link.id ? 'ring-2 ring-primary/30' : ''}`}>
                        <GripVertical className="w-4 h-4 text-muted-foreground/40 shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{link.title}</p>
                          <p className="text-xs text-muted-foreground truncate">{link.url}</p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button onClick={() => toggleLink(link.id, !link.is_active)}
                            className="p-1.5 rounded-lg hover:bg-accent transition-colors">
                            {link.is_active ? <Eye className="w-3.5 h-3.5 text-muted-foreground" /> : <EyeOff className="w-3.5 h-3.5 text-muted-foreground/50" />}
                          </button>
                          <button onClick={() => setEditingLink(link)}
                            className="p-1.5 rounded-lg hover:bg-accent transition-colors text-xs text-muted-foreground font-medium">
                            Editar
                          </button>
                          <button onClick={() => removeLink(link.id)}
                            className="p-1.5 rounded-lg hover:bg-destructive/10 transition-colors">
                            <Trash2 className="w-3.5 h-3.5 text-destructive" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <Button onClick={saveDraft} disabled={saving} className="w-full gap-1.5">
                  {saving ? <><Loader2 className="w-4 h-4 animate-spin" />Guardando...</>
                    : saved ? <><Check className="w-4 h-4" />Guardado</>
                    : 'Guardar enlaces'}
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Promos Tab */}
          {tab === 'promos' && (
            <Card className="border-border/50">
              <CardContent className="p-6 space-y-5">
                <div className="flex items-start gap-3">
                  <Gift className="w-5 h-5 text-primary mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-medium">Promociones y descuentos</p>
                    <p className="text-xs text-muted-foreground">
                      Subí una imagen con tu promo y el código que el cliente puede copiar. Se muestra como un botón debajo de tus enlaces.
                    </p>
                  </div>
                </div>

                {!isPro ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800/40 dark:bg-amber-950 dark:text-amber-100">
                    Las promociones están disponibles en Bio Pro. Mejorá tu plan para mostrarlas en tu Bio.
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium">Mostrar promoción</p>
                        <p className="text-xs text-muted-foreground">Aparece en la Bio debajo de los enlaces.</p>
                      </div>
                      <button onClick={() => setPromoEnabled(v => !v)}
                        className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${promoEnabled ? 'bg-primary' : 'bg-muted'}`}>
                        <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${promoEnabled ? 'translate-x-5' : ''}`} />
                      </button>
                    </div>

                    <div className="space-y-2">
                      <label className="text-sm font-medium">Texto del botón</label>
                      <Input value={promoLabel} onChange={e => setPromoLabel(e.target.value)}
                        placeholder="Ej: Promoción, Descuento, Regalo" maxLength={40} />
                      <p className="text-xs text-muted-foreground">
                        Así se verá el botón en tu Bio. Si lo dejás vacío se usa "{DEFAULT_PROMO_LABEL}".
                      </p>
                    </div>

                    <div className="space-y-2">
                      <label className="text-sm font-medium">Código de descuento</label>
                      <div className="flex items-center gap-2">
                        <Input value={promoCode} onChange={e => setPromoCode(e.target.value)}
                          placeholder="Ej: SPA10" className="font-mono" />
                        <Button variant="outline" size="sm" onClick={copyPromoCode} disabled={!promoCode.trim()} className="gap-1.5 shrink-0">
                          {promoCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          {promoCopied ? 'Copiado' : 'Copiar'}
                        </Button>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        El cliente lo copia desde tu Bio y lo usa en la tienda o al reservar.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <label className="text-sm font-medium">Imagen de la promoción</label>
                      <input ref={promoInputRef} type="file" accept="image/*" className="hidden"
                        onChange={e => { const f = e.target.files?.[0]; if (f) uploadPromoImage(f); }} />
                      {promoImage ? (
                        <div className="relative group rounded-xl overflow-hidden border">
                          <img src={promoImage} alt="Promoción" className="w-full max-h-80 object-contain bg-muted/30" />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                            <Button variant="secondary" size="sm" onClick={() => promoInputRef.current?.click()} disabled={uploading} className="gap-1">
                              {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />} Cambiar
                            </Button>
                            <Button variant="destructive" size="sm" onClick={() => setPromoImage('')} className="gap-1">
                              <X className="w-3.5 h-3.5" /> Quitar
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <button onClick={() => promoInputRef.current?.click()} disabled={uploading}
                          className="w-full h-40 rounded-xl border-2 border-dashed border-muted-foreground/25 flex flex-col items-center justify-center hover:border-primary/50 hover:bg-accent/50 transition-colors">
                          {uploading ? <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /> : <Upload className="w-6 h-6 text-muted-foreground" />}
                          <p className="text-sm text-muted-foreground mt-1">Subir imagen de la promoción</p>
                          <p className="text-xs text-muted-foreground/70">JPG, PNG o WebP</p>
                        </button>
                      )}
                      <p className="text-xs text-muted-foreground">
                        Podés hacerla en Canva. Se muestra completa, sin recortes.
                      </p>
                    </div>

                    <div className="flex gap-2">
                      <Button onClick={savePromo} disabled={promoSaving} className="flex-1 gap-1.5">
                        {promoSaving ? <><Loader2 className="w-4 h-4 animate-spin" />Guardando...</>
                          : promoSaved ? <><Check className="w-4 h-4" />Guardado</>
                          : 'Guardar promoción'}
                      </Button>
                      {promoLink && (
                        <Button variant="outline" onClick={deletePromo} className="gap-1.5">
                          <Trash2 className="w-4 h-4" />Eliminar
                        </Button>
                      )}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          )}

          {/* Appearance Tab */}
          {tab === 'appearance' && (
            <Card className="border-border/50">
              <CardContent className="p-6 space-y-6">
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={async () => {
                    if (!business?.id) return;
                    setBioThemeId('');
                    const { data } = await supabase.from('branding').select('*').eq('business_id', business.id).maybeSingle();
                    if (!data) return;
                    handleFieldChange('primary_color', data.primary_color || '#059669');
                    handleFieldChange('title_color', data.text_color || '#ffffff');
                    handleFieldChange('description_color', data.muted_color || data.text_color || '#e6e6e6');
                    handleFieldChange('social_icon_color', data.muted_color || '#9ca3af');
                    handleFieldChange('bg_solid_color', data.background_color || '#ffffff');
                    handleFieldChange('bg_gradient_from', data.background_color || '#f0fdf4');
                    handleFieldChange('bg_gradient_to', data.card_bg_color || '#dcfce7');
                    saveDraft();
                  }}>Copiar paleta de Apariencia</Button>
                  <Button variant="outline" size="sm" onClick={() => {
                    setBioThemeId('');
                    handleFieldChange('primary_color', '#059669');
                    handleFieldChange('title_color', null);
                    handleFieldChange('description_color', null);
                    handleFieldChange('social_icon_color', null);
                    handleFieldChange('bg_type', 'solid');
                    handleFieldChange('bg_solid_color', '#ffffff');
                    handleFieldChange('bg_gradient_from', '#f0fdf4');
                    handleFieldChange('bg_gradient_to', '#dcfce7');
                    handleFieldChange('bg_position', '50% 50%');
                    handleFieldChange('bg_opacity', 0);
                    handleFieldChange('button_style', 'rounded');
                    handleFieldChange('button_shadow', true);
                    saveDraft();
                  }} title="Restaurar valores predeterminados"><RotateCcw className="w-4 h-4" /></Button>
                </div>

                <div>
                  <label className="text-sm font-medium text-foreground mb-3 block">Temas predefinidos</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {allThemes.map(t => (
                      <button key={t.id} onClick={() => {
                        setBioThemeId(t.id);
                        handleFieldChange('primary_color', t.tokens.primary);
                        handleFieldChange('title_color', t.tokens.text);
                        handleFieldChange('description_color', t.tokens.textMuted);
                        handleFieldChange('social_icon_color', t.tokens.textMuted);
                        handleFieldChange('bg_solid_color', t.tokens.background);
                        handleFieldChange('bg_gradient_from', t.tokens.background);
                        handleFieldChange('bg_gradient_to', t.tokens.cardBg);
                        saveDraft();
                      }}
                        className={`relative flex items-center gap-1.5 rounded-xl border-2 p-2.5 transition-all ${
                          bioThemeId === t.id ? 'border-primary ring-2 ring-primary/20' : 'border-border hover:border-muted-foreground/30'
                        }`}>
                        <div className="flex gap-1">
                          <div className="h-4 w-4 rounded-full border border-white/20" style={{ backgroundColor: t.tokens.primary }} />
                          <div className="h-4 w-4 rounded-full border border-white/20" style={{ backgroundColor: t.tokens.background }} />
                          <div className="h-4 w-4 rounded-full border border-white/20" style={{ backgroundColor: t.tokens.cardBg }} />
                          <div className="h-4 w-4 rounded-full border border-white/20" style={{ backgroundColor: t.tokens.text }} />
                        </div>
                        <span className="text-[11px] font-medium text-muted-foreground truncate">{t.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <Separator />

                <div className="space-y-2">
                  <label className="text-sm font-medium">Color fondo botones</label>
                  <div className="flex items-center gap-3">
                    <ColorField
                      value={profile?.primary_color || '#059669'}
                      fallback="#059669"
                      placeholder="#059669"
                      onChange={v => { handleFieldChange('primary_color', v); debouncedSave(); }}
                      swatchClassName="h-10 w-10"
                      inputClassName="w-32 font-mono text-sm"
                      ariaLabel="Color fondo botones"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Color del título</label>
                  <p className="text-xs text-muted-foreground">Color del nombre en tu bio</p>
                  <div className="flex items-center gap-3">
                    <ColorField
                      value={profile?.title_color || ''}
                      fallback="#ffffff"
                      placeholder="#ffffff"
                      onChange={v => { handleFieldChange('title_color', v); debouncedSave(); }}
                      swatchClassName="h-10 w-10"
                      inputClassName="w-32 font-mono text-sm"
                      ariaLabel="Color del título"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Color de descripción</label>
                  <p className="text-xs text-muted-foreground">Color de la descripción y ciudad</p>
                  <div className="flex items-center gap-3">
                    <ColorField
                      value={profile?.description_color || ''}
                      fallback="#ffffff"
                      placeholder="#ffffff"
                      onChange={v => { handleFieldChange('description_color', v); debouncedSave(); }}
                      swatchClassName="h-10 w-10"
                      inputClassName="w-32 font-mono text-sm"
                      ariaLabel="Color de descripción"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Color de íconos sociales</label>
                  <div className="flex items-center gap-3">
                    <ColorField
                      value={profile?.social_icon_color || ''}
                      fallback="#9ca3af"
                      placeholder="#9ca3af"
                      onChange={v => { handleFieldChange('social_icon_color', v || null); debouncedSave(); }}
                      swatchClassName="h-10 w-10"
                      inputClassName="w-32 font-mono text-sm"
                      ariaLabel="Color de íconos sociales"
                    />
                  </div>
                </div>
                <Separator />
                {isPro ? (
                  <BioTextStyleFields
                    styles={profile?.text_styles || {}}
                    onChange={next => { handleFieldChange('text_styles', next); debouncedSave(); }}
                  />
                ) : (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800/40 dark:bg-amber-950 dark:text-amber-100">
                    La tipografía personalizada está disponible en Bio Pro. Mejorá tu plan para usar fuentes, tamaños, negrita y cursiva.
                  </div>
                )}
                <div className="space-y-2">
                  <label className="text-sm font-medium">Fondo</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['solid', 'gradient', 'image'] as const).map(type => {
                      const locked = type === 'image' && !isPro;
                      return (
                        <button key={type} disabled={locked}
                          onClick={() => { handleFieldChange('bg_type', type); saveDraft(); }}
                          className={`p-3 rounded-xl border text-sm font-medium transition-all ${
                            displayBgType === type ? 'border-primary ring-2 ring-primary/20' : 'border-border/50 hover:border-border'
                          } ${locked ? 'opacity-50 cursor-not-allowed' : ''}`}>
                          {type === 'solid' ? 'Sólido' : type === 'gradient' ? 'Degradado' : locked ? 'Imagen (Pro)' : 'Imagen'}
                        </button>
                      );
                    })}
                  </div>
                  {!isPro && (
                    <p className="text-xs text-amber-700 dark:text-amber-300">
                      La imagen de fondo y el encuadre están disponibles en Bio Pro.
                    </p>
                  )}
                </div>
                {(displayBgType === 'solid' || displayBgType === 'image') && (
                  <div className="space-y-2">
                    <label className="text-sm font-medium">
                      {displayBgType === 'image' ? 'Color base' : 'Color de fondo'}
                    </label>
                    {profile && displayBgType === 'image' && (
                      <p className="text-xs text-muted-foreground">
                        Se ve detrás de la imagen mientras carga. Recomendado subir la foto horizontal (3:2), con el sujeto centrado y en la parte de arriba.
                      </p>
                    )}
                    <div className="flex items-center gap-3">
                      <ColorField
                        value={profile?.bg_solid_color || '#ffffff'}
                        fallback="#ffffff"
                        placeholder="#ffffff"
                        onChange={v => { handleFieldChange('bg_solid_color', v); debouncedSave(); }}
                        swatchClassName="h-10 w-10"
                        inputClassName="w-32 font-mono text-sm"
                        ariaLabel="Color de fondo"
                      />
                    </div>
                  </div>
                )}
                {profile && displayBgType === 'gradient' && (
                  <div className="space-y-3">
                    <label className="text-sm font-medium">Degradado</label>
                    <div className="grid grid-cols-3 gap-2">
                      {BIO_BG_PRESETS.map(preset => (
                        <button key={preset.label} onClick={() => { handleFieldChange('bg_gradient_from', preset.from); handleFieldChange('bg_gradient_to', preset.to); saveDraft(); }}
                          className={`h-12 rounded-xl border-2 transition-all ${
                            profile.bg_gradient_from === preset.from ? 'border-primary ring-2 ring-primary/20' : 'border-border/50'
                          }`}
                          style={{ background: `linear-gradient(135deg, ${preset.from}, ${preset.to})` }} />
                      ))}
                    </div>
                    <div className="flex gap-3">
                      <div className="space-y-1 flex-1">
                        <label className="text-xs text-muted-foreground">Desde</label>
                        <div className="flex items-center gap-2">
                          <ColorField
                            value={profile.bg_gradient_from}
                            fallback="#f0fdf4"
                            placeholder="#f0fdf4"
                            onChange={v => { handleFieldChange('bg_gradient_from', v); debouncedSave(); }}
                            className="flex-1 min-w-0"
                            swatchClassName="h-8 w-8"
                            inputClassName="text-xs font-mono"
                            ariaLabel="Degradado desde"
                          />
                        </div>
                      </div>
                      <div className="space-y-1 flex-1">
                        <label className="text-xs text-muted-foreground">Hasta</label>
                        <div className="flex items-center gap-2">
                          <ColorField
                            value={profile.bg_gradient_to}
                            fallback="#dcfce7"
                            placeholder="#dcfce7"
                            onChange={v => { handleFieldChange('bg_gradient_to', v); debouncedSave(); }}
                            className="flex-1 min-w-0"
                            swatchClassName="h-8 w-8"
                            inputClassName="text-xs font-mono"
                            ariaLabel="Degradado hasta"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}
                {profile && displayBgType === 'image' && (
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Imagen de fondo</label>
                    <p className="text-xs text-muted-foreground">
                      Recomendado: 1600 × 1600 px (1:1), JPG o WebP de menos de 500 KB. Dejá el sujeto centrado: en PC se recorta arriba/abajo y en móvil a los costados.
                    </p>
                    <input ref={bgInputRef} type="file" accept="image/*" className="hidden"
                      onChange={e => { const f = e.target.files?.[0]; if (f) uploadBgImage(f); }} />
                    {profile.bg_image_url ? (
                      <div className="relative group rounded-xl overflow-hidden">
                        <img src={profile.bg_image_url} alt="Fondo" className="w-full h-32 object-cover"
                          style={{ objectPosition: profile.bg_position || '50% 50%' }} />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                          <Button variant="secondary" size="sm" onClick={() => bgInputRef.current?.click()} disabled={uploading} className="gap-1">
                            {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />} Cambiar
                          </Button>
                          <Button variant="destructive" size="sm" onClick={() => { handleFieldChange('bg_image_url', null); saveDraft(); }} className="gap-1">
                            <X className="w-3.5 h-3.5" /> Quitar
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <button onClick={() => bgInputRef.current?.click()} disabled={uploading}
                        className="w-full h-32 rounded-xl border-2 border-dashed border-muted-foreground/25 flex flex-col items-center justify-center hover:border-primary/50 hover:bg-accent/50 transition-colors">
                        {uploading ? <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /> : <Upload className="w-6 h-6 text-muted-foreground" />}
                        <p className="text-sm text-muted-foreground mt-1">Subir imagen de fondo</p>
                        <p className="text-xs text-muted-foreground/70">JPG, PNG o WebP</p>
                      </button>
                    )}
                    {profile.bg_image_url && (
                      <div className="rounded-xl border bg-muted/20 p-3">
                        <ImagePositionField
                          imageUrl={profile.bg_image_url}
                          value={profile.bg_position}
                          onChange={value => { handleFieldChange('bg_position', value); debouncedSave(); }}
                        />
                      </div>
                    )}
                  </div>
                )}
                {isPro ? (
                  <>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Capa de color sobre el fondo</label>
                      <div className="flex items-center gap-3">
                        <ColorField
                          value={profile?.bg_overlay_color || '#000000'}
                          fallback="#000000"
                          placeholder="#000000"
                          onChange={v => { handleFieldChange('bg_overlay_color', v); debouncedSave(); }}
                          swatchClassName="h-10 w-10"
                          showInput={false}
                          ariaLabel="Capa de color sobre el fondo"
                        />
                        <Button variant="outline" size="sm"
                          onClick={() => { handleFieldChange('bg_overlay_color', '#000000'); debouncedSave(); }}>
                          Negro
                        </Button>
                        <Button variant="outline" size="sm"
                          onClick={() => { handleFieldChange('bg_overlay_color', '#ffffff'); debouncedSave(); }}>
                          Blanco
                        </Button>
                      </div>
                      <label className="text-sm font-medium block pt-2">Intensidad</label>
                      <div className="flex items-center gap-3">
                        {/* Sin appearance-none: en Chrome eso borraba el control
                            deslizante y quedaba una barra que no se podia arrastrar. */}
                        <input type="range" min={0} max={100}
                          value={profile?.bg_opacity ?? 0}
                          onChange={e => { handleFieldChange('bg_opacity', parseInt(e.target.value)); debouncedSave(); }}
                          className="flex-1 cursor-pointer accent-primary" />
                        <span className="text-sm font-mono text-muted-foreground w-10 text-right">{profile?.bg_opacity ?? 0}%</span>
                      </div>
                      <p className="text-xs text-muted-foreground">En 0% se ve el fondo limpio. Subí la intensidad para teñirlo y que el texto se lea mejor.</p>
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Estilo de botones</label>
                      <div className="grid grid-cols-3 gap-2">
                        {BIO_BUTTON_STYLES.map(s => (
                          <button key={s.value} onClick={() => { handleFieldChange('button_style', s.value); saveDraft(); }}
                            className={`p-3 border text-sm font-medium transition-all ${
                              profile?.button_style === s.value ? 'border-primary ring-2 ring-primary/20 bg-primary/5' : 'border-border/50 hover:border-border'
                            }`}
                            style={{ borderRadius: s.value === 'pill' ? '9999px' : s.value === 'square' ? '8px' : '12px' }}>
                            {s.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium">Sombra en botones</p>
                        <p className="text-xs text-muted-foreground">Efecto de elevación sutil</p>
                      </div>
                      <button onClick={() => { handleFieldChange('button_shadow', !profile?.button_shadow); saveDraft(); }}
                        className={`relative w-11 h-6 rounded-full transition-colors ${profile?.button_shadow ? 'bg-primary' : 'bg-muted'}`}>
                        <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${profile?.button_shadow ? 'translate-x-5' : ''}`} />
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800/40 dark:bg-amber-950 dark:text-amber-100">
                    La capa de color sobre el fondo, el estilo y la sombra de botones están disponibles en Bio Pro.
                  </div>
                )}
                <Button onClick={saveDraft} disabled={saving} className="w-full gap-1.5">
                  {saving ? <><Loader2 className="w-4 h-4 animate-spin" />Guardando...</>
                    : saved ? <><Check className="w-4 h-4" />Guardado</>
                    : 'Guardar apariencia'}
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Stats Tab */}
          {tab === 'stats' && (
            <Card className="border-border/50">
              <CardContent className="p-6 space-y-6">
                {stats ? (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-xl bg-muted/30 p-4">
                        <p className="text-xs text-muted-foreground">Visitas (30 días)</p>
                        <p className="text-2xl font-bold mt-1">{stats.totalVisits.toLocaleString()}</p>
                      </div>
                      <div className="rounded-xl bg-muted/30 p-4">
                        <p className="text-xs text-muted-foreground">Clicks totales</p>
                        <p className="text-2xl font-bold mt-1">{stats.totalClicks.toLocaleString()}</p>
                      </div>
                    </div>
                    {stats.clicksByLink.length > 0 && (
                      <div>
                        <p className="text-sm font-medium mb-3">Clicks por enlace</p>
                        <div className="space-y-2">
                          {stats.clicksByLink.map((item) => {
                            const pct = stats.totalClicks > 0 ? (item.count / stats.totalClicks) * 100 : 0;
                            return (
                              <div key={item.link_id} className="space-y-1">
                                <div className="flex items-center justify-between text-sm">
                                  <span className="font-medium">{item.title}</span>
                                  <span className="text-muted-foreground">{item.count}</span>
                                </div>
                                <div className="h-1.5 rounded-full bg-muted/50 overflow-hidden">
                                  <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: profile?.primary_color || '#059669' }} />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    {stats.dailyClicks.length > 0 && (
                      <div>
                        <p className="text-sm font-medium mb-3">Clicks diarios</p>
                        <div className="flex items-end gap-1 h-20">
                          {stats.dailyClicks.map(d => {
                            const max = Math.max(...stats.dailyClicks.map(x => x.count), 1);
                            return (
                              <div key={d.date} className="flex-1 flex flex-col items-center gap-1">
                                <div className="w-full rounded-t transition-all" style={{
                                  height: `${(d.count / max) * 100}%`,
                                  minHeight: '4px',
                                  background: profile?.primary_color || '#059669',
                                  opacity: 0.7,
                                }} />
                                <span className="text-[9px] text-muted-foreground">{d.date.slice(5)}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="py-10 text-center">
                    <BarChart3 className="w-8 h-8 mx-auto mb-2 text-muted-foreground/30" />
                    <p className="text-sm text-muted-foreground">Cargando estadísticas...</p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* QR Tab */}
          {tab === 'qr' && (
            <Card className="border-border/50">
              <CardContent className="p-6 flex flex-col items-center space-y-6">
                <div className="bg-white p-6 rounded-2xl shadow-sm">
                  <QrCodeFromUrl url={publicUrl} color={profile?.primary_color || '#059669'} />
                </div>
                <div className="text-center space-y-1">
                  <p className="text-sm font-medium">Código QR de tu bio</p>
                  <p className="text-xs text-muted-foreground">Escanealo para abrir tu página</p>
                </div>
                <div className="w-full max-w-sm space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">Enlace de tu bio</label>
                  <Input
                    readOnly
                    value={publicUrl}
                    onFocus={e => e.currentTarget.select()}
                    onClick={e => e.currentTarget.select()}
                    className="text-xs font-mono"
                  />
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  <Button variant="outline" size="sm" onClick={copyLink} className="gap-1.5">
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copiado' : 'Copiar enlace'}
                  </Button>
                  <Button variant="outline" size="sm" onClick={shareLink} className="gap-1.5">
                    <Share2 className="w-3.5 h-3.5" /> Compartir
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => downloadQR(publicUrl, profile?.primary_color || '#059669')} className="gap-1.5">
                    <Download className="w-3.5 h-3.5" /> Descargar PNG
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right: Preview */}
        <div className="lg:col-span-2">
          <div className="sticky top-4">
            <div className="mx-auto max-w-[280px] mt-12">
              <div className="rounded-[2.5rem] border-[6px] border-gray-900 bg-gray-900 overflow-hidden shadow-2xl">
                <div className="rounded-[2rem] overflow-hidden relative" style={{
                  backgroundColor: profile?.bg_solid_color || '#ffffff',
                  background: profile?.bg_type === 'gradient'
                    ? `linear-gradient(135deg, ${profile.bg_gradient_from}, ${profile.bg_gradient_to})`
                    : isPro && profile?.bg_type === 'image' && profile.bg_image_url
                    ? `url(${profile.bg_image_url}) ${profile.bg_position || '50% 50%'}/cover`
                    : profile?.bg_solid_color || '#ffffff',
                  minHeight: '500px',
                }}>
                  {isPro && (profile?.bg_opacity ?? 0) > 0 && (
                    <div className="absolute inset-0" style={{ backgroundColor: profile?.bg_overlay_color || '#000000', opacity: (profile?.bg_opacity ?? 0) / 100 }} />
                  )}
                  <div className="relative p-6 flex flex-col items-center text-center space-y-5 pt-10">
                    {profile?.avatar_url ? (
                      <img src={profile.avatar_url} alt="" className="w-20 h-20 rounded-full object-cover border-2 border-white/20 shadow-lg" />
                    ) : (
                      <div className="w-20 h-20 rounded-full flex items-center justify-center text-2xl font-bold text-white shadow-lg"
                        style={{ background: profile?.primary_color || '#059669' }}>
                        {(profile?.name || 'N')[0]?.toUpperCase()}
                      </div>
                    )}
                    <div>
                      <h3 className="font-sans font-bold text-lg" style={{ ...(profile?.title_color ? { color: profile.title_color } : {}), ...getBioTextStyle(previewTextStyles, 'title') }}>{profile?.name || 'Tu negocio'}</h3>
                      {profile?.description && <p className="text-xs mt-1" style={{ ...(profile?.description_color ? { color: profile.description_color } : { opacity: 0.7 }), ...getBioTextStyle(previewTextStyles, 'description') }}>{profile.description}</p>}
                      {profile?.city && <p className="text-xs mt-1" style={{ ...(profile?.description_color ? { color: profile.description_color } : { opacity: 0.5 }), ...getBioTextStyle(previewTextStyles, 'text') }}>{profile.city}</p>}
                    </div>
                    <div className="flex items-center gap-3">
                      {profile?.social_instagram && <span className={`transition-opacity ${profile?.social_icon_color ? '' : 'opacity-60 hover:opacity-100'}`} style={{ color: profile.social_icon_color || undefined }}><SocialIcon name="instagram" /></span>}
                      {profile?.social_tiktok && <span className={`transition-opacity ${profile?.social_icon_color ? '' : 'opacity-60 hover:opacity-100'}`} style={{ color: profile.social_icon_color || undefined }}><SocialIcon name="tiktok" /></span>}
                      {profile?.social_facebook && <span className={`transition-opacity ${profile?.social_icon_color ? '' : 'opacity-60 hover:opacity-100'}`} style={{ color: profile.social_icon_color || undefined }}><SocialIcon name="facebook" /></span>}
                      {profile?.social_youtube && <span className={`transition-opacity ${profile?.social_icon_color ? '' : 'opacity-60 hover:opacity-100'}`} style={{ color: profile.social_icon_color || undefined }}><SocialIcon name="youtube" /></span>}
                      {profile?.social_twitter && <span className={`transition-opacity ${profile?.social_icon_color ? '' : 'opacity-60 hover:opacity-100'}`} style={{ color: profile.social_icon_color || undefined }}><SocialIcon name="twitter" /></span>}
                      {profile?.social_linkedin && <span className={`transition-opacity ${profile?.social_icon_color ? '' : 'opacity-60 hover:opacity-100'}`} style={{ color: profile.social_icon_color || undefined }}><SocialIcon name="linkedin" /></span>}
                    </div>
                    <div className="w-full space-y-2.5">
                      {links.filter(l => l.is_active && !isPromoIcon(l.icon)).map(link => (
                        <div key={link.id}
                          className={`w-full px-4 py-3 text-sm font-medium text-center transition-all hover:scale-[1.02] ${
                            getButtonRadius(isPro ? profile?.button_style || 'rounded' : 'rounded')
                          } ${isPro && profile?.button_shadow ? 'shadow-md hover:shadow-lg' : ''}`}
                          style={{
                            background: isPro ? (link.color || profile?.primary_color || '#059669') : (profile?.primary_color || '#059669'),
                            color: '#ffffff',
                            ...getBioTextStyle(previewTextStyles, 'links'),
                          }}>
                          {link.title}
                        </div>
                      ))}
                      {isPro && promoEnabled && promoCode.trim() && promoImage.trim() && (
                        <div
                          className={`w-full px-4 py-3 text-sm font-medium text-center transition-all hover:scale-[1.02] ${
                            getButtonRadius(isPro ? profile?.button_style || 'rounded' : 'rounded')
                          } ${isPro && profile?.button_shadow ? 'shadow-md hover:shadow-lg' : ''}`}
                          style={{ background: profile?.primary_color || '#059669', color: '#ffffff', ...getBioTextStyle(previewTextStyles, 'links') }}>
                          {promoLabel.trim() || DEFAULT_PROMO_LABEL}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Dialog open={showLinkLimit} onOpenChange={setShowLinkLimit}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Límite de enlaces alcanzado</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 text-sm text-muted-foreground">
            <p>Tu plan actual permite hasta 3 enlaces activos.</p>
            <p>Pasá a <strong className="text-foreground">Bio Pro</strong> para tener enlaces ilimitados y desbloquear todas las funciones premium de tu Bio.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowLinkLimit(false)}>Ahora no</Button>
            <Button asChild>
              <a href={BIO_PRO_LINK} target="_blank" rel="noopener noreferrer" onClick={() => setShowLinkLimit(false)}>
                Quiero Bio Pro
              </a>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Link Dialog */}
      <AddLinkDialog open={showAddLink} onClose={() => setShowAddLink(false)} onAdd={addLink} />
      {editingLink && (
        <EditLinkDialog link={editingLink} isPro={isPro} onClose={() => setEditingLink(null)} onSave={(fields) => updateLink(editingLink.id, fields)} />
      )}
    </div>
  );
}

function AddLinkDialog({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (title: string, url: string, icon: string) => void }) {
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  // El selector de icono se saco de la interfaz: confundia al cliente y la
  // pagina publica nunca lo dibuja. Se sigue mandando 'link' para no cambiar la
  // firma de addLink ni dejar la columna en null.
  const handleSave = () => { if (title.trim() && url.trim()) { onAdd(title.trim(), url.trim(), 'link'); setTitle(''); setUrl(''); } };
  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-md rounded-2xl">
        <DialogHeader><DialogTitle>Nuevo enlace</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Título</label>
            <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Reservar turno" />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">URL</label>
            <Input value={url} onChange={e => setUrl(e.target.value)} placeholder="https://..." />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={handleSave} disabled={!title.trim() || !url.trim()}>Agregar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EditLinkDialog({ link, isPro, onClose, onSave }: { link: BioLink; isPro: boolean; onClose: () => void; onSave: (fields: Partial<BioLink>) => void }) {
  const [title, setTitle] = useState(link.title);
  const [url, setUrl] = useState(link.url);
  const [icon] = useState(link.icon || 'link');
  const [color, setColor] = useState(link.color || '');
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-md rounded-2xl">
        <DialogHeader><DialogTitle>Editar enlace</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Título</label>
            <Input value={title} onChange={e => setTitle(e.target.value)} />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">URL</label>
            <Input value={url} onChange={e => setUrl(e.target.value)} />
          </div>
          {isPro ? (
            <div className="space-y-2">
              <label className="text-sm font-medium">Color del botón (opcional)</label>
              <div className="flex items-center gap-3">
                <ColorField
                  value={color}
                  fallback="#059669"
                  placeholder="#059669"
                  onChange={setColor}
                  swatchClassName="h-10 w-10"
                  inputClassName="w-32 font-mono text-sm"
                  ariaLabel="Color del botón"
                />
                <Button variant="outline" size="sm" onClick={() => setColor('')}>Usar color principal</Button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800/40 dark:bg-amber-950 dark:text-amber-100">
              El color personalizado de cada enlace está disponible en Bio Pro. En tu plan actual se usa el color principal de tu Bio.
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => onSave({ title: title.trim(), url: url.trim(), icon, color: isPro ? (color || null) : null })}>Guardar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function QrCodeFromUrl({ url, color }: { url: string; color: string }) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setSrc(null);
    QRCode.toDataURL(url, { width: 200, margin: 1, color: { dark: opaqueHex(color, '#059669'), light: '#ffffff' } })
      .then(dataUrl => { if (!cancelled) setSrc(dataUrl); })
      .catch(() => { if (!cancelled) setSrc(null); });
    return () => { cancelled = true; };
  }, [url, color]);

  if (!src) {
    return (
      <div className="w-[200px] h-[200px] flex items-center justify-center">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return <img src={src} alt="Código QR de tu bio" width={200} height={200} className="block" />;
}

async function downloadQR(url: string, color: string): Promise<void> {
  const dataUrl = await QRCode.toDataURL(url, { width: 512, margin: 2, color: { dark: opaqueHex(color, '#059669'), light: '#ffffff' } });
  const link = document.createElement('a');
  link.download = 'qr-bio.png';
  link.href = dataUrl;
  link.click();
}