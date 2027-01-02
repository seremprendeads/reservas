import { useState, useEffect, useRef } from 'react';
import { XCircle, Eye, EyeOff, Camera, Save, Loader2, Download, Upload, AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../components/ui/card';
import { Alert, AlertDescription } from '../../components/ui/alert';
import { Separator } from '../../components/ui/separator';
import { Avatar } from '../../components/ui/avatar';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../../components/ui/dialog';
import { useBusiness } from '../../contexts/BusinessContext';
import { authInvoke, describeFunctionError } from './helpers';
import { setEmail as setSessionEmail, setName as setSessionName } from '../../lib/admin-session';
import { useImageUpload } from '../../hooks/useImageUpload';
import { LegalInfoSection } from './LegalInfoSection';
import { DomainManager } from './DomainManager';

const MAX_BACKUP_MB = 10;

type RestorePreview = {
  fileName: string;
  sourceName: string;
  sections: { label: string; detail: string }[];
};

type PendingRestore = {
  backup: Record<string, unknown>;
  preview: RestorePreview;
};

function isObj(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function buildRestorePreview(fileName: string, backup: Record<string, unknown>): RestorePreview {
  const data = isObj(backup.data) ? backup.data : {};
  const business = isObj(data.business) ? data.business : {};
  const bio = isObj(data.bio) ? data.bio : {};
  const shop = isObj(data.shop) ? data.shop : {};
  const len = (value: unknown) => (Array.isArray(value) ? value.length : 0);

  const sections: { label: string; detail: string }[] = [];
  const addCount = (label: string, count: number, singular: string, plural: string) => {
    sections.push({ label, detail: `${count} ${count === 1 ? singular : plural}` });
  };

  const businessFields: string[] = [];
  if (business.timezone) businessFields.push('zona horaria');
  if (business.currency) businessFields.push('moneda');
  if (business.language) businessFields.push('idioma');
  if (businessFields.length > 0) {
    sections.push({ label: 'Configuración general', detail: businessFields.join(', ') });
  }
  if (isObj(data.branding)) {
    sections.push({ label: 'Apariencia', detail: 'colores, tipografías, logo y tienda' });
  }
  if (isObj(data.legal_info)) {
    sections.push({ label: 'Datos legales', detail: 'datos fiscales y de contacto' });
  }
  if (isObj(data.client_form) && Object.keys(data.client_form).length > 0) {
    sections.push({ label: 'Formulario con IA', detail: 'textos, enlaces y estilos' });
  }
  addCount('Servicios', len(data.services), 'servicio', 'servicios');
  addCount('Disponibilidad', len(data.availability_settings), 'día', 'días');
  addCount('Configuración de reservas', len(data.settings), 'ajuste', 'ajustes');
  addCount('Perfiles de Bio', len(bio.profiles), 'perfil', 'perfiles');
  addCount('Enlaces de Bio', len(bio.links), 'enlace', 'enlaces');
  addCount('Sitio web', len(data.landing_pages), 'página', 'páginas');
  addCount('Categorías de tienda', len(shop.categories), 'categoría', 'categorías');
  addCount('Productos de tienda', len(shop.products), 'producto', 'productos');
  addCount('Promociones', len(data.promotions), 'promoción', 'promociones');

  return {
    fileName,
    sourceName: typeof business.name === 'string' ? business.name : '',
    sections,
  };
}

export function ProfileManager({
  adminEmail, adminName, avatarUrl, onRefresh, showSuccess, onProfileUpdated, onAvatarChange, showLegalInfo = true, showDomainManager = true
}: {
  adminEmail: string;
  adminName: string;
  avatarUrl: string;
  onRefresh: () => void;
  showSuccess: (msg: string) => void;
  onProfileUpdated: (name: string, email: string) => void;
  onAvatarChange: (url: string) => void;
  // false en plan gratuito: los datos legales son para Sitio web, Reservas y Mini tienda
  showLegalInfo?: boolean;
  // false en plan gratuito: el dominio propio se gestiona con planes pagos o trial activo
  showDomainManager?: boolean;
}) {
  const { business, refreshBusiness } = useBusiness();
  const [bizName, setBizName] = useState(business?.name || '');
  const [name, setName] = useState(adminName);
  const [email, setEmail] = useState(adminEmail);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [removingAvatar, setRemovingAvatar] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [backupError, setBackupError] = useState('');
  const [restoreError, setRestoreError] = useState('');
  const [resetError, setResetError] = useState('');
  const [pendingRestore, setPendingRestore] = useState<PendingRestore | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [resetting, setResetting] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const { uploading, fileInputRef, handleFileChange } = useImageUpload({
    bucket: 'avatars',
    filePrefix: `avatar-${adminEmail.replace(/[^a-zA-Z0-9]/g, '_')}`,
    maxFileSize: 2 * 1024 * 1024,
  });

  useEffect(() => {
    if (business?.name) setBizName(business.name);
  }, [business?.name]);

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    handleFileChange(e, async (publicUrl) => {
      const { data, error: saveError } = await authInvoke('admin-update-profile', {
        avatar_url: publicUrl,
      });
      if (saveError || data?.success === false) {
        const message = data?.error
          || (saveError ? await describeFunctionError(saveError, 'Error al guardar logo') : 'Error al guardar logo');
        throw new Error(message);
      }
      onAvatarChange(publicUrl);
      onRefresh();
      showSuccess('Logo actualizado en todo el sitio');
    }, (msg) => setError(msg));
  };

  const removeAvatar = async () => {
    setError('');
    setRemovingAvatar(true);
    try {
      const { data, error: saveError } = await authInvoke('admin-update-profile', {
        avatar_url: '',
      });
      if (saveError || data?.success === false) {
        setError(data?.error
          || (saveError ? await describeFunctionError(saveError, 'Error al eliminar logo') : 'Error al eliminar logo'));
        return;
      }
      onAvatarChange('');
      onRefresh();
      showSuccess('Logo eliminado de todo el sitio');
    } catch (err) {
      setError(await describeFunctionError(err, 'Error al eliminar logo'));
    } finally {
      setRemovingAvatar(false);
    }
  };

  const handleDownloadBackup = async () => {
    setBackupError('');
    setRestoreError('');
    setResetError('');
    setBackingUp(true);
    try {
      const { data, error: fnError } = await authInvoke('admin-backup');
      if (fnError || !data?.success || !data.backup) {
        const message = fnError
          ? await describeFunctionError(fnError, 'No se pudo generar el backup')
          : (data?.error || 'No se pudo generar el backup');
        setBackupError(message);
        return;
      }

      const json = JSON.stringify(data.backup, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const link = document.createElement('a');
      link.href = url;
      link.download = `backup-${business?.slug || 'negocio'}-${stamp}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      showSuccess('Backup completo descargado');
    } catch (err) {
      setBackupError(await describeFunctionError(err, 'Error al descargar el backup'));
    } finally {
      setBackingUp(false);
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setRestoreError('');
    setBackupError('');
    setResetError('');
    if (!file) return;

    if (file.size > MAX_BACKUP_MB * 1024 * 1024) {
      setRestoreError(`El archivo supera el máximo permitido (${MAX_BACKUP_MB} MB).`);
      return;
    }

    try {
      const raw = await file.text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        setRestoreError('El archivo no es un JSON válido.');
        return;
      }

      if (
        !isObj(parsed)
        || parsed.format !== 'bioweblink-backup'
        || parsed.format_version !== 1
        || !isObj(parsed.data)
      ) {
        setRestoreError('El archivo no es un backup válido de BiowebLink.');
        return;
      }

      setPendingRestore({ backup: parsed, preview: buildRestorePreview(file.name, parsed) });
    } catch {
      setRestoreError('No se pudo leer el archivo.');
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore) return;
    setRestoreError('');
    setRestoring(true);
    try {
      const sourceBusinessId = pendingRestore.backup.business_id;
      const { data, error: fnError } = await authInvoke('admin-restore-backup', {
        backup: pendingRestore.backup,
        confirm_overwrite: true,
      });

      if (fnError || !data?.success) {
        const message = fnError
          ? await describeFunctionError(fnError, 'No se pudo restaurar el backup')
          : (data?.error || 'No se pudo restaurar el backup');
        setPendingRestore(null);
        setRestoreError(message);
        return;
      }

      if (
        business?.id
        && typeof sourceBusinessId === 'string'
        && sourceBusinessId
        && sourceBusinessId !== business.id
      ) {
        try {
          const sourceKey = `bioweblink_client_form_v1_${sourceBusinessId}`;
          const targetKey = `bioweblink_client_form_v1_${business.id}`;
          const raw = localStorage.getItem(sourceKey);
          if (raw && !localStorage.getItem(targetKey)) localStorage.setItem(targetKey, raw);
        } catch {
          // Sin acceso a localStorage: no es bloqueante.
        }
      }

      setPendingRestore(null);
      refreshBusiness();
      onRefresh();
      const logoWarning = typeof data.logo_warning === 'string' ? data.logo_warning : '';
      if (logoWarning) setRestoreError(logoWarning);
      showSuccess(
        data.logo_uploaded === true
          ? 'Backup restaurado y logo subido en todos los perfiles'
          : 'Backup restaurado correctamente',
      );
    } catch (err) {
      setPendingRestore(null);
      setRestoreError(await describeFunctionError(err, 'Error al restaurar el backup'));
    } finally {
      setRestoring(false);
    }
  };

  const handleResetAccount = async () => {
    if (!business?.id) {
      setResetError('No hay un negocio activo.');
      return;
    }
    const confirmed = window.confirm(
      'Esto borrará de forma permanente: la landing y el JSON del constructor, formularios, Bio, servicios y planes, productos, categorías, pedidos, inventario, promociones, reservas, lista de espera, disponibilidad, fechas bloqueadas y legales.\n\nBranding y configuración vuelven a sus valores iniciales.\n\nSe conservan: acceso, usuarios, plan, logo del perfil, medios de pago y dominios personalizados.\n\n¿Resetear la cuenta a cero?',
    );
    if (!confirmed) return;

    setBackupError('');
    setRestoreError('');
    setResetError('');
    setResetting(true);
    try {
      const { data, error: fnError } = await authInvoke('admin-reset-account', {
        confirm_reset: true,
      });
      if (fnError || !data?.success) {
        const message = fnError
          ? await describeFunctionError(fnError, 'No se pudo resetear la cuenta')
          : (data?.error || 'No se pudo resetear la cuenta');
        setResetError(message);
        return;
      }

      try {
        localStorage.removeItem(`landing-hero-original:${business.id}`);
        localStorage.removeItem(`bioweblink_client_form_v1_${business.id}`);
        for (const key of Object.keys(localStorage)) {
          if (key.startsWith('reservas_branding_')) localStorage.removeItem(key);
        }
      } catch {
        // Sin acceso a localStorage: no es bloqueante.
      }

      refreshBusiness();
      onRefresh();
      showSuccess('Cuenta reseteada a cero');
    } catch (err) {
      setResetError(await describeFunctionError(err, 'Error al resetear la cuenta'));
    } finally {
      setResetting(false);
    }
  };

  const handleSave = async () => {
    setError('');

    const cleanEmail = email.trim().toLowerCase();
    const cleanAdminEmail = adminEmail.trim().toLowerCase();

    if (!name.trim()) {
      setError('El nombre es obligatorio');
      return;
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Ingresá un email válido');
      return;
    }
    if (newPassword && newPassword.length < 6) {
      setError('La nueva contraseña debe tener al menos 6 caracteres');
      return;
    }
    if (newPassword && newPassword !== confirmPassword) {
      setError('Las contraseñas nuevas no coinciden');
      return;
    }

    setSaving(true);
    try {
      if (bizName.trim() && bizName.trim() !== business?.name && business?.id) {
        const { data: bizRes, error: bizFnError } = await authInvoke('admin-update-business', {
          name: bizName.trim(),
        });
        if (bizFnError || bizRes?.success === false) {
          setError(bizRes?.error || 'Error al actualizar el negocio');
          return;
        }
        refreshBusiness();
      }

      const { data, error: fnError } = await authInvoke('admin-update-profile', {
        name: name.trim(),
        newEmail: cleanEmail !== cleanAdminEmail ? cleanEmail : null,
        newPassword: newPassword || null,
      });

      if (fnError || !data?.success) {
        setError(data?.error || 'Error al guardar el perfil');
        return;
      }

      setSessionEmail(cleanEmail);
      setSessionName(name.trim());

      onProfileUpdated(name.trim(), cleanEmail);
      onRefresh();
      showSuccess('Perfil actualizado correctamente');
      setNewPassword('');
      setConfirmPassword('');
    } catch {
      setError('Error al conectar con el servidor');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Card className="shadow-[0_8px_30px_rgba(0,0,0,.05)]">
        <CardHeader>
          <CardTitle className="font-display">Mi Perfil</CardTitle>
          <CardDescription>Actualizá tus datos de administrador</CardDescription>
        </CardHeader>
        <CardContent>
          {error && (
            <Alert variant="destructive" className="mb-6">
              <XCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-5">
            {/* Avatar */}
            <div className="flex flex-col items-center gap-4">
              <div className="relative group">
                <Avatar
                  fallback={name.charAt(0).toUpperCase() || 'A'}
                  src={avatarUrl || null}
                  className="h-24 w-24 rounded-full ring-4 ring-background shadow-xl"
                />
                <label className="absolute inset-0 flex cursor-pointer items-center justify-center rounded-full bg-black/0 transition-all duration-200 group-hover:bg-black/40">
                  <Camera className="h-8 w-8 text-white opacity-0 transition-all duration-200 group-hover:opacity-100" />
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleAvatarUpload}
                    disabled={uploading}
                  />
                </label>
              </div>
              <div className="text-center">
                <p className="text-sm font-medium">{name || 'Admin'}</p>
                <p className="text-xs text-muted-foreground">Se usa como logo en página, bio, tienda y panel · 200×200px · Máx 2MB</p>
              </div>
              <div className="flex gap-3">
                <Button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading || removingAvatar}
                  variant="outline"
                  size="sm"
                >
                  {uploading ? 'Subiendo...' : avatarUrl ? 'Cambiar logo' : 'Subir logo'}
                </Button>
                {avatarUrl && (
                  <Button onClick={removeAvatar} disabled={uploading || removingAvatar} variant="ghost" size="sm" className="text-destructive">
                    {removingAvatar ? 'Eliminando...' : 'Eliminar'}
                  </Button>
                )}
              </div>
            </div>

            <Separator />

            <div className="space-y-3">
              <label className="text-sm font-medium text-foreground">Nombre</label>
              <Input type="text" value={name} onChange={(e) => setName(e.target.value)} className="h-12 rounded-xl" />
            </div>
            <div className="space-y-3">
              <label className="text-sm font-medium text-foreground">Email</label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="h-12 rounded-xl" />
            </div>
            <Separator />
            <div className="space-y-3">
              <label className="text-sm font-medium text-foreground">Nombre del negocio</label>
              <Input type="text" value={bizName} onChange={(e) => setBizName(e.target.value)}
                placeholder="Tatoo Greco" className="h-12 rounded-xl" />
              <p className="text-xs text-muted-foreground">
                Tus links: <span className="font-mono">{window.location.origin}/bio/{bizName.trim() ? bizName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-').replace(/-+/g, '-') : '...'}</span><span className="font-mono">, /reservas/…, /tienda/…</span>
              </p>
            </div>
            <Separator />
            <p className="text-sm text-muted-foreground">
              Dejá los campos en blanco si no querés cambiar la contraseña.
            </p>

            <div className="space-y-3">
              <label className="text-sm font-medium text-foreground">Nueva contraseña</label>
              <div className="relative">
                <Input type={showNewPassword ? 'text' : 'password'} value={newPassword} onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••" className="h-12 rounded-xl pr-12" />
                <button type="button" onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-all duration-200">
                  {showNewPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>
            <div className="space-y-3">
              <label className="text-sm font-medium text-foreground">Confirmar nueva contraseña</label>
              <div className="relative">
                <Input type={showConfirmPassword ? 'text' : 'password'} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••" className="h-12 rounded-xl pr-12" />
                <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-all duration-200">
                  {showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <Button onClick={handleSave} disabled={saving} size="lg" className="w-full gap-1.5 transition-all duration-200">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {saving ? 'Guardando...' : 'Guardar cambios'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {showDomainManager && <DomainManager showSuccess={showSuccess} />}

      {/* Datos legales del negocio: alimentan /privacidad/:slug, /cookies/:slug y /condiciones/:slug */}
      {showLegalInfo && <LegalInfoSection adminEmail={adminEmail} showSuccess={showSuccess} />}

      <Card className="shadow-[0_8px_30px_rgba(0,0,0,.05)]">
        <CardHeader>
          <CardTitle className="font-display flex items-center gap-2">
            <Download className="h-5 w-5 text-primary" />
            Backup de recuperación
          </CardTitle>
          <CardDescription>
            Descargá una copia completa de los datos y diseños de tu aplicación.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-xs text-muted-foreground leading-relaxed">
            Incluye el negocio, estilos y diseños usados (branding, Bio y sitio web), servicios,
            reservas, productos, pedidos, promociones, equipo y el listado de archivos con sus URLs.
            No incluye contraseñas ni credenciales de pago.
          </p>
          <p className="text-xs text-muted-foreground leading-relaxed">
            También podés subir un backup de BiowebLink para replicar su configuración y diseños
            en este negocio. Se reemplazan los datos de configuración actuales; no se restauran
            reservas, pedidos, clientes, estadísticas ni usuarios.
          </p>
          {(backupError || restoreError || resetError) && (
            <Alert variant="destructive">
              <XCircle className="h-4 w-4" />
              <AlertDescription>{backupError || restoreError || resetError}</AlertDescription>
            </Alert>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Button
              onClick={handleDownloadBackup}
              disabled={backingUp || restoring || resetting}
              variant="outline"
              size="lg"
              className="w-full gap-1.5"
            >
              {backingUp ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              {backingUp ? 'Preparando backup...' : 'Descargar backup completo'}
            </Button>
            <Button
              onClick={() => restoreInputRef.current?.click()}
              disabled={backingUp || restoring || resetting}
              variant="outline"
              size="lg"
              className="w-full gap-1.5"
            >
              {restoring ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              {restoring ? 'Restaurando...' : 'Subir backup'}
            </Button>
            <input
              ref={restoreInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleRestoreFile}
            />
          </div>
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 space-y-3">
            <div>
              <h4 className="text-sm font-medium text-destructive">Resetear cuenta a cero</h4>
              <p className="text-xs text-foreground/60 mt-1">
                Borra el contenido y el JSON del constructor, y devuelve branding y configuración a
                sus valores iniciales. Se conservan acceso, usuarios, plan, logo del perfil, medios
                de pago y dominios personalizados.
              </p>
            </div>
            <Button
              variant="destructive"
              onClick={handleResetAccount}
              disabled={resetting || backingUp || restoring}
              className="w-full gap-1.5"
            >
              {resetting ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
              {resetting ? 'Reseteando cuenta...' : 'Resetear todo a cero'}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={pendingRestore !== null}
        onOpenChange={(open) => {
          if (!open && !restoring) setPendingRestore(null);
        }}
      >
        <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              Restaurar backup
            </DialogTitle>
            <DialogDescription>
              {pendingRestore && (
                <>
                  Vas a reemplazar la configuración actual de{' '}
                  <strong>{business?.name || 'tu negocio'}</strong> con el backup{' '}
                  <span className="font-mono break-all">{pendingRestore.preview.fileName}</span>.
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          {pendingRestore && (
            <div className="space-y-4 text-sm">
              {pendingRestore.preview.sections.length > 0 ? (
                <div>
                  <p className="mb-2 font-medium">Se va a restaurar:</p>
                  <ul className="space-y-1">
                    {pendingRestore.preview.sections.map((section) => (
                      <li
                        key={section.label}
                        className="flex items-start justify-between gap-3 rounded-lg bg-muted/50 px-3 py-1.5"
                      >
                        <span>{section.label}</span>
                        <span className="text-right text-muted-foreground">{section.detail}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="text-muted-foreground">
                  El backup no contiene secciones de configuración para restaurar.
                </p>
              )}

              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription className="space-y-1.5 text-xs leading-relaxed">
                  <p>
                    Esta acción reemplaza servicios, estilos, Bio, sitio web, catálogo y promociones
                    actuales. No se puede deshacer.
                  </p>
                  <p>
                    Los productos actuales de la tienda se envían a la papelera para conservar el
                    historial de pedidos.
                  </p>
                  <p>
                    No se restauran reservas, pedidos, clientes, estadísticas ni usuarios/contraseñas.
                    El logo del backup se sube al almacenamiento de este negocio y se aplica en todos
                    los perfiles; las demás imágenes externas mantienen sus URLs originales.
                  </p>
                </AlertDescription>
              </Alert>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPendingRestore(null)}
              disabled={restoring}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmRestore}
              disabled={restoring || !pendingRestore || pendingRestore.preview.sections.length === 0}
            >
              {restoring ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              {restoring ? 'Restaurando...' : 'Restaurar backup'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
