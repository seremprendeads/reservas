import { useState, useEffect } from 'react';
import { ExternalLink, CalendarCheck, Plus, Edit, Trash2, X, Check, Package, Palette } from 'lucide-react';
import { supabase, Service, ServicePack } from '../../lib/supabase';
import { compressImage } from '../../lib/image-utils';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Badge } from '../../components/ui/badge';
import { Card, CardContent } from '../../components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../../components/ui/dialog';
import { useBusiness } from '../../contexts/BusinessContext';
import { authInvoke } from './helpers';
import { useImageUpload } from '../../hooks/useImageUpload';
import { IconSelector } from '../../modules/landing/admin/components/IconSelector';

type ServicesTab = 'servicios' | 'apariencia';

export function ServicesManager({ appearanceSlot }: { appearanceSlot?: React.ReactNode } = {}) {
  const { business } = useBusiness();
  const [activeTab, setActiveTab] = useState<ServicesTab>('servicios');
  const { uploading: uploadingImg, fileInputRef: imgInputRef, handleFileChange } = useImageUpload({
    bucket: 'branding',
    filePrefix: 'service',
    maxFileSize: 5 * 1024 * 1024,
    compress: async (f) => {
      if (f.size > 500 * 1024 || f.type !== 'image/gif') {
        return compressImage(f, { maxWidth: 800, maxHeight: 800, quality: 0.8 });
      }
      return f;
    },
  });
  const [services, setServices] = useState<Service[]>([]);
  const [showDialog, setShowDialog] = useState(false);
  const [editing, setEditing] = useState<Service | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [pack, setPack] = useState<ServicePack>({ features: [] });
  const [price, setPrice] = useState('');
  const [currency, setCurrency] = useState('ARS');
  const [imageUrl, setImageUrl] = useState('');
  const [imgError, setImgError] = useState('');
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const showNotification = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 3000);
  };

  useEffect(() => { if (business?.id) loadServices(); }, [business?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadServices = async () => {
    if (!business?.id) return;
    const { data } = await supabase.from('services').select('*').eq('business_id', business.id).order('sort_order');
    if (data) setServices(data);
  };

  const handleServiceImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImgError('');
    handleFileChange(e, (url) => setImageUrl(url), (msg) => setImgError(msg));
  };

  const openNew = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setPack({ features: [] });
    setPrice('');
    setCurrency('ARS');
    setImageUrl('');
    setShowDialog(true);
  };

  const openEdit = (s: Service) => {
    setEditing(s);
    setName(s.name);
    setDescription(s.description || '');
    setPack(s.pack || { features: [] });
    setPrice(String(s.price));
    setCurrency(s.currency);
    setImageUrl(s.image_url || '');
    setShowDialog(true);
  };

  const addFeature = () => {
    setPack(p => ({ ...p, features: [...(p.features || []), { icon: 'CheckCircle', text: '', price: '' }] }));
  };
  const removeFeature = (i: number) => {
    setPack(p => ({ ...p, features: (p.features || []).filter((_, idx) => idx !== i) }));
  };
  const updateFeature = (i: number, field: 'icon' | 'text' | 'price', value: string) => {
    setPack(p => {
      const features = [...(p.features || [])];
      features[i] = { ...features[i], [field]: value };
      return { ...p, features };
    });
  };
  const setPackField = (field: 'total' | 'bg_color' | 'text_color' | 'button_color', value: string) => {
    setPack(p => ({ ...p, [field]: value }));
  };

  const save = async () => {
    if (!name.trim() || !price || !business?.id) return;
    const packPayload = (pack.features?.length || pack.total?.trim())
      ? { ...pack, features: pack.features || [] }
      : null;
    const { error } = editing
      ? await authInvoke('admin-manage-services', {
          action: 'update',
          service_id: editing.id,
          name: name.trim(),
          description: description.trim(),
          price: parseFloat(price),
          currency,
          image_url: imageUrl || null,
          pack: packPayload,
        })
      : await authInvoke('admin-manage-services', {
          action: 'create',
          name: name.trim(),
          description: description.trim(),
          price: parseFloat(price),
          currency,
          image_url: imageUrl || null,
          pack: packPayload,
        });
    if (error) {
      showNotification('error', 'Error al guardar el servicio');
      return;
    }
    showNotification('success', editing ? 'Servicio actualizado' : 'Servicio creado');
    setShowDialog(false);
    loadServices();
  };

  const toggleActive = async (s: Service) => {
    const { error } = await authInvoke('admin-manage-services', {
      action: 'toggle_active',
      service_id: s.id,
      is_active: !s.is_active,
    });
    if (error) {
      showNotification('error', 'Error al cambiar estado');
      return;
    }
    loadServices();
  };

  const remove = async (id: string) => {
    const { error } = await authInvoke('admin-manage-services', {
      action: 'delete',
      service_id: id,
    });
    if (error) {
      showNotification('error', 'Error al eliminar el servicio');
      return;
    }
    showNotification('success', 'Servicio eliminado');
    setDeleteTarget(null);
    loadServices();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold font-display">Reservas de servicios</h2>
          <p className="text-xs sm:text-sm text-muted-foreground">
            {activeTab === 'servicios'
              ? 'Administrá los servicios que ofrecés'
              : 'Personalizá cómo se ve tu página de reservas'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a href={`/reservas/${business?.slug || '...'}`} target="_blank" rel="noopener noreferrer">
            <Button variant="outline" size="sm" className="gap-1.5 transition-all duration-200"><ExternalLink className="w-3.5 h-3.5" />Ver reservas</Button>
          </a>
          {activeTab === 'servicios' && (
            <Button onClick={openNew} size="sm" className="transition-all duration-200"><Plus className="w-4 h-4 sm:mr-1.5" /><span className="hidden sm:inline">Nuevo servicio</span></Button>
          )}
        </div>
      </div>

      {/* Pestañas: Servicios y Apariencia viven en la misma pantalla */}
      <div className="flex gap-1 bg-muted/50 p-1 rounded-xl">
        {([
          { id: 'servicios' as const, label: 'Servicios', icon: <Package className="w-4 h-4" /> },
          { id: 'apariencia' as const, label: 'Apariencia', icon: <Palette className="w-4 h-4" /> },
        ]).map(t => (
          <button key={t.id} onClick={() => setActiveTab(t.id)}
            className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg transition-all flex-1 justify-center ${
              activeTab === t.id ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
            }`}>
            {t.icon}<span>{t.label}</span>
          </button>
        ))}
      </div>

      {activeTab === 'apariencia' ? (
        appearanceSlot ?? null
      ) : (
      <>

      {notification && (
        <div className={`rounded-xl px-4 py-3 text-sm font-medium transition-all duration-200 ${
          notification.type === 'success'
            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
            : 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400'
        }`}>
          {notification.message}
        </div>
      )}

      <Card className="shadow-[0_8px_30px_rgba(0,0,0,.05)] rounded-2xl border-border/60">
        <CardContent className="p-0">
          {services.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16">
              <CalendarCheck className="h-14 w-14 text-muted-foreground/20 mb-4" />
              <p className="text-sm text-muted-foreground">No hay servicios creados</p>
            </div>
          ) : (
            <div className="divide-y divide-border/60">
              {services.map((s) => (
                <div key={s.id} className="flex flex-col sm:flex-row sm:items-center justify-between px-4 sm:px-8 py-3 sm:py-6 gap-3 transition-all duration-200 hover:bg-muted/40">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 sm:gap-3 flex-wrap">
                      <span className="font-medium text-sm sm:text-base">{s.name}</span>
                      {!s.is_active && <Badge variant="secondary" className="text-[10px] sm:text-xs">Inactivo</Badge>}
                    </div>
                    {s.description && <p className="text-xs sm:text-sm text-muted-foreground whitespace-pre-line">{s.description}</p>}
                    <p className="text-xs sm:text-sm font-medium text-primary">
                      ${s.price.toLocaleString('es-AR')}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    <Button variant="outline" size="sm" className="transition-all duration-200" onClick={() => toggleActive(s)} title={s.is_active ? 'Desactivar' : 'Activar'}>
                      {s.is_active ? 'Desactivar' : 'Activar'}
                    </Button>
                    <Button variant="outline" size="sm" className="transition-all duration-200 px-2 sm:px-3" onClick={() => openEdit(s)} title="Editar">
                      <Edit className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline ml-1">Editar</span>
                    </Button>
                    <Button variant="destructive" size="sm" className="transition-all duration-200 px-2 sm:px-3" onClick={() => setDeleteTarget(s.id)} title="Eliminar">
                      <Trash2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline ml-1">Eliminar</span>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      </>
      )}

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-h-[85vh] flex flex-col">
          <DialogHeader className="shrink-0">
            <DialogTitle>{editing ? 'Editar servicio' : 'Nuevo servicio'}</DialogTitle>
            <DialogDescription>Completá los datos del servicio</DialogDescription>
          </DialogHeader>
          {/* flex-1 + overflow-y-auto: si el contenido no entra, scrollea acá
              adentro y el footer con Guardar queda siempre visible. */}
          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            <div className="space-y-3">
              <label className="text-sm font-medium">Nombre</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej: Corte de cabello" className="h-10 rounded-xl" />
            </div>
            <div className="space-y-3">
              <label className="text-sm font-medium">Descripción (opcional)</label>
              <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ej: Corte y peinado completo" className="h-10 rounded-xl" />
            </div>

            <div className="rounded-xl border p-4 space-y-4">
              <div>
                <p className="text-sm font-medium">Pack (opcional)</p>
                <p className="text-xs text-muted-foreground">
                  Se muestra en la página de reservas como una tarjeta con los servicios incluidos.
                </p>
              </div>

              <div className="rounded-xl border bg-muted/20 p-3 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium">Servicios incluidos</p>
                    <p className="text-[11px] text-muted-foreground">Cada servicio puede tener su ícono y un precio opcional.</p>
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={addFeature}>
                    <Plus className="h-3.5 w-3.5 mr-1" /> Servicio
                  </Button>
                </div>
                {(pack.features || []).map((feature, fi) => (
                  <div key={fi} className="rounded-lg border bg-background p-3 space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="flex-1">
                        <IconSelector value={feature.icon} onChange={v => updateFeature(fi, 'icon', v)} />
                      </div>
                      <Button type="button" variant="ghost" size="sm" className="text-destructive h-9 px-2" onClick={() => removeFeature(fi)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    <Input value={feature.text} onChange={e => updateFeature(fi, 'text', e.target.value)}
                      placeholder="Servicio (ej: Masaje relajante)" className="h-10 rounded-xl" />
                    <Input value={feature.price || ''} onChange={e => updateFeature(fi, 'price', e.target.value)}
                      placeholder="Precio opcional (ej: $ 20000)" className="h-10 rounded-xl" />
                  </div>
                ))}
                {(pack.features || []).length === 0 && (
                  <p className="text-[11px] text-muted-foreground">Todavía no agregaste servicios al pack.</p>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Total del pack</label>
                <Input value={pack.total || ''} onChange={e => setPackField('total', e.target.value)}
                  placeholder="Ej: $ 64000" className="h-10 rounded-xl" />
              </div>

              <div className="grid grid-cols-3 gap-3 pt-1">
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Fondo de la tarjeta</label>
                  <div className="flex items-center gap-2">
                    <input type="color" value={pack.bg_color || '#fff5fa'}
                      onChange={e => setPackField('bg_color', e.target.value)}
                      className="h-9 w-9 shrink-0 rounded-lg border border-input cursor-pointer" />
                    <span className="text-xs text-muted-foreground font-mono">{pack.bg_color || '#fff5fa'}</span>
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Texto</label>
                  <div className="flex items-center gap-2">
                    <input type="color" value={pack.text_color || '#545454'}
                      onChange={e => setPackField('text_color', e.target.value)}
                      className="h-9 w-9 shrink-0 rounded-lg border border-input cursor-pointer" />
                    <span className="text-xs text-muted-foreground font-mono">{pack.text_color || '#545454'}</span>
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Botón</label>
                  <div className="flex items-center gap-2">
                    <input type="color" value={pack.button_color || '#9d4edd'}
                      onChange={e => setPackField('button_color', e.target.value)}
                      className="h-9 w-9 shrink-0 rounded-lg border border-input cursor-pointer" />
                    <span className="text-xs text-muted-foreground font-mono">{pack.button_color || '#9d4edd'}</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-3">
                <label className="text-sm font-medium">Precio</label>
                <Input type="number" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="1500" className="h-10 rounded-xl" />
              </div>
              <div className="space-y-3">
                <label className="text-sm font-medium">Moneda</label>
                <Input value={currency} onChange={(e) => setCurrency(e.target.value)} placeholder="ARS" className="h-10 rounded-xl" />
              </div>
            </div>
            <div className="space-y-3">
              <label className="text-sm font-medium">Imagen (opcional)</label>
              <div className="flex items-center gap-3">
                <Button type="button" variant="outline" size="sm" className="transition-all duration-200" onClick={() => imgInputRef.current?.click()} disabled={uploadingImg}>
                  {uploadingImg ? 'Subiendo...' : imageUrl ? 'Cambiar' : 'Subir imagen'}
                </Button>
                {imageUrl && <Button type="button" variant="ghost" size="sm" className="transition-all duration-200" onClick={() => setImageUrl('')}>Quitar</Button>}
                <input ref={imgInputRef} type="file" accept="image/*" className="hidden" onChange={handleServiceImageChange} />
              </div>
              <p className="text-xs text-muted-foreground">Recomendado: imagen cuadrada, fondo claro, menos de 1MB</p>
              {imgError && (
                <p className="text-xs text-destructive mt-1">{imgError}</p>
              )}
              {imageUrl && (
                <img src={imageUrl} alt="Preview" className="mt-2 h-16 w-24 rounded-xl object-cover border border-border/60" />
              )}
            </div>
          </div>
          <DialogFooter className="shrink-0 pt-2">
            <Button variant="outline" className="transition-all duration-200" onClick={() => setShowDialog(false)}>Cancelar</Button>
            <Button onClick={save} disabled={!name.trim() || !price} className="transition-all duration-200">Guardar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <DialogContent className="sm:max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-center font-display">Eliminar servicio</DialogTitle>
            <DialogDescription className="text-center">
              ¿Estás seguro? Esta acción no se puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-3 justify-center pt-2">
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancelar</Button>
            <Button variant="destructive" onClick={() => deleteTarget && remove(deleteTarget)}>Eliminar</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}