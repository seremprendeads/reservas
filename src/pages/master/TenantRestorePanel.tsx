import { useRef, useState } from 'react';
import { AlertTriangle, CheckCircle, Loader2, Upload } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Alert, AlertDescription } from '../../components/ui/alert';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../../components/ui/dialog';
import { masterGetToken } from '../../lib/master-session';

const MAX_BACKUP_MB = 10;
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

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

  if (isObj(data.branding)) {
    sections.push({ label: 'Apariencia', detail: 'colores, tipografías, logo y tienda' });
  }
  if (isObj(data.legal_info)) {
    sections.push({ label: 'Datos legales', detail: 'datos fiscales y de contacto' });
  }
  if (isObj(data.client_form) && Object.keys(data.client_form).length > 0) {
    sections.push({ label: 'Formulario con IA', detail: 'textos, enlaces y estilos' });
  } else if (
    (Array.isArray(data.landing_pages) && data.landing_pages.length > 0)
    || isObj(data.branding)
    || isObj(data.bio)
    || isObj(data.shop)
  ) {
    sections.push({ label: 'Formulario con IA', detail: 'se completa automáticamente' });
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

function copyClientFormFromSource(sourceBusinessId: unknown, targetBusinessId: string) {
  if (typeof sourceBusinessId !== 'string' || !sourceBusinessId || sourceBusinessId === targetBusinessId) return;
  try {
    const sourceKey = `bioweblink_client_form_v1_${sourceBusinessId}`;
    const targetKey = `bioweblink_client_form_v1_${targetBusinessId}`;
    const raw = localStorage.getItem(sourceKey);
    if (!raw || localStorage.getItem(targetKey)) return;
    localStorage.setItem(targetKey, raw);
  } catch {
    // Sin acceso a localStorage: no es bloqueante.
  }
}

async function invokeMasterRestore(body: Record<string, unknown>) {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/master-restore-backup`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'apikey': SUPABASE_ANON_KEY,
      'Authorization': `Bearer ${masterGetToken()}`,
    },
    body: JSON.stringify(body),
  });
  let data: Record<string, unknown> | null = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    return { data: null, error: (data?.error as string) || 'No se pudo restaurar el backup' };
  }
  return { data, error: null };
}

export function TenantRestorePanel({
  tenant,
  onRestored,
}: {
  tenant: { id: string; name: string; slug: string };
  onRestored?: () => void;
}) {
  const [pendingRestore, setPendingRestore] = useState<PendingRestore | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setError('');
    setSuccess('');
    if (!file) return;

    if (file.size > MAX_BACKUP_MB * 1024 * 1024) {
      setError(`El archivo supera el máximo permitido (${MAX_BACKUP_MB} MB).`);
      return;
    }

    try {
      const raw = await file.text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        setError('El archivo no es un JSON válido.');
        return;
      }

      if (
        !isObj(parsed)
        || parsed.format !== 'bioweblink-backup'
        || parsed.format_version !== 1
        || !isObj(parsed.data)
      ) {
        setError('El archivo no es un backup válido de BiowebLink.');
        return;
      }

      setPendingRestore({ backup: parsed, preview: buildRestorePreview(file.name, parsed) });
    } catch {
      setError('No se pudo leer el archivo.');
    }
  };

  const handleConfirm = async () => {
    if (!pendingRestore) return;
    setError('');
    setRestoring(true);
    try {
      const sourceBusinessId = pendingRestore.backup.business_id;
      const { data, error: fnError } = await invokeMasterRestore({
        business_id: tenant.id,
        backup: pendingRestore.backup,
        confirm_overwrite: true,
      });
      setPendingRestore(null);
      if (fnError || !data?.success) {
        setError(fnError || 'No se pudo restaurar el backup');
        return;
      }
      copyClientFormFromSource(sourceBusinessId, tenant.id);
      const logoWarning = typeof data.logo_warning === 'string' ? data.logo_warning : '';
      if (logoWarning) setError(logoWarning);
      setSuccess(
        data.logo_uploaded === true
          ? `Setup demo restaurado en ${tenant.name} con el logo subido en todos los perfiles.`
          : `Setup demo restaurado en ${tenant.name}.`,
      );
      onRestored?.();
    } catch {
      setPendingRestore(null);
      setError('Error de conexión al restaurar el backup.');
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-3">
      <div>
        <p className="text-sm font-medium text-foreground">Setup demo / backup</p>
        <p className="text-xs text-foreground/60 mt-0.5">
          Subí el backup JSON del nicho (gym, tattoo, spa, etc.) para cargar todo el setup en este negocio.
          No modifica usuarios, contraseñas, reservas, clientes ni conexiones de pago.
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {success && (
        <Alert className="border-emerald-500/40 bg-emerald-500/10">
          <CheckCircle className="h-4 w-4 text-emerald-600" />
          <AlertDescription className="text-emerald-700">{success}</AlertDescription>
        </Alert>
      )}

      <div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={restoring}
          onClick={() => inputRef.current?.click()}
        >
          {restoring ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          {restoring ? 'Restaurando...' : 'Subir setup demo (JSON)'}
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={handleFile}
        />
      </div>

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
              Restaurar setup en {tenant.name}
            </DialogTitle>
            <DialogDescription>
              {pendingRestore && (
                <>
                  Vas a reemplazar la configuración actual de <strong>{tenant.name}</strong> con el backup{' '}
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
                    actuales de <strong>{tenant.name}</strong>. No se puede deshacer.
                  </p>
                  <p>
                    Los productos actuales de la tienda se envían a la papelera para conservar el
                    historial de pedidos.
                  </p>
                  <p>
                    No se restauran reservas, pedidos, clientes, estadísticas, usuarios/contraseñas
                    ni conexiones de pago. El logo del backup se sube al almacenamiento de este negocio y se aplica en todos los perfiles; las demás imágenes externas mantienen sus URLs originales.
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
              onClick={handleConfirm}
              disabled={restoring || !pendingRestore || pendingRestore.preview.sections.length === 0}
            >
              {restoring ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              {restoring ? 'Restaurando...' : 'Restaurar setup'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
