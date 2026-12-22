import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Globe,
  Info,
  Loader2,
  MessageCircle,
  RefreshCw,
  Trash2,
  XCircle,
} from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../components/ui/card';
import { Alert, AlertDescription } from '../../components/ui/alert';
import { Badge } from '../../components/ui/badge';
import { Separator } from '../../components/ui/separator';
import { authInvoke, describeFunctionError } from './helpers';
import { whatsappLink } from '../../modules/subscription/lib/plans';

interface DnsRecord {
  type: string;
  name: string;
  value: string;
}

type DomainStatus = 'pending' | 'verified' | 'error';

interface DomainInfo {
  id: string;
  domain: string;
  url: string;
  status: DomainStatus;
  dns_records: DnsRecord[];
  challenges: DnsRecord[];
  last_error: string | null;
  verified_at: string | null;
  created_at: string | null;
}

async function responseError(error: unknown, data: Record<string, unknown> | null, fallback: string) {
  if (error) return describeFunctionError(error, fallback);
  if (data && data.success === false && typeof data.error === 'string' && data.error) return data.error;
  return fallback;
}

async function fetchDomain(): Promise<{ ok: true; domain: DomainInfo | null } | { ok: false; error: string }> {
  try {
    const { data, error } = await authInvoke('admin-manage-domain', { action: 'get' });
    if (error || !data?.success) {
      return { ok: false, error: await responseError(error, data, 'No se pudo cargar el dominio.') };
    }
    return { ok: true, domain: (data.domain as DomainInfo | null) ?? null };
  } catch (err) {
    return { ok: false, error: await describeFunctionError(err, 'No se pudo cargar el dominio.') };
  }
}

function statusMeta(status: DomainStatus) {
  if (status === 'verified') {
    return { variant: 'success' as const, label: 'Verificado', icon: <CheckCircle2 className="h-3.5 w-3.5" /> };
  }
  if (status === 'error') {
    return { variant: 'destructive' as const, label: 'Revisar', icon: <AlertTriangle className="h-3.5 w-3.5" /> };
  }
  return { variant: 'warning' as const, label: 'Pendiente de DNS', icon: <AlertTriangle className="h-3.5 w-3.5" /> };
}

function DnsRecordRow({
  record,
  copyKey,
  copiedKey,
  onCopy,
  disabled,
}: {
  record: DnsRecord;
  copyKey: string;
  copiedKey: string | null;
  onCopy: (key: string, value: string) => void;
  disabled?: boolean;
}) {
  const copied = copiedKey === copyKey;
  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="font-mono uppercase">{record.type}</Badge>
          <span className="text-xs text-muted-foreground">Nombre</span>
          <code className="rounded bg-background px-2 py-0.5 font-mono text-xs">{record.name}</code>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">Valor</span>
          <code className="break-all rounded bg-background px-2 py-0.5 font-mono text-xs">{record.value}</code>
        </div>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => onCopy(copyKey, record.value)}
        disabled={disabled}
        className="shrink-0 gap-1.5"
      >
        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
        {copied ? 'Copiado' : 'Copiar valor'}
      </Button>
    </div>
  );
}

export function DomainManager({ showSuccess }: { showSuccess: (msg: string) => void }) {
  const [domain, setDomain] = useState<DomainInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [input, setInput] = useState('');
  const [actionError, setActionError] = useState('');
  const [adding, setAdding] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    const result = await fetchDomain();
    if (result.ok) {
      setDomain(result.domain);
      setLoadError('');
    } else {
      setLoadError(result.error);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const busy = adding || verifying || removing;

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 2000);
    } catch {
      setActionError('No se pudo copiar al portapapeles. Seleccioná el valor manualmente.');
    }
  };

  const handleAdd = async () => {
    setActionError('');
    const value = input.trim();
    if (!value) {
      setActionError('Ingresá el dominio que compraste, por ejemplo tunegocio.com');
      return;
    }

    setAdding(true);
    try {
      const { data, error } = await authInvoke('admin-manage-domain', { action: 'add', domain: value });
      if (error || !data?.success || !data.domain) {
        setActionError(await responseError(error, data, 'No se pudo agregar el dominio.'));
        return;
      }
      const added = data.domain as DomainInfo;
      setDomain(added);
      setInput('');
      showSuccess(
        added.status === 'verified'
          ? 'Dominio agregado y verificado correctamente'
          : 'Dominio agregado. Configurá los registros DNS para continuar',
      );
    } catch (err) {
      setActionError(await describeFunctionError(err, 'No se pudo agregar el dominio.'));
    } finally {
      setAdding(false);
    }
  };

  const handleVerify = async () => {
    setActionError('');
    setVerifying(true);
    try {
      const { data, error } = await authInvoke('admin-manage-domain', { action: 'verify' });
      if (error || !data?.success || !data.domain) {
        setActionError(await responseError(error, data, 'No se pudo verificar el dominio.'));
        return;
      }
      const updated = data.domain as DomainInfo;
      setDomain(updated);
      if (updated.status === 'verified') {
        showSuccess('Dominio verificado correctamente');
      }
    } catch (err) {
      setActionError(await describeFunctionError(err, 'No se pudo verificar el dominio.'));
    } finally {
      setVerifying(false);
    }
  };

  const handleRemove = async () => {
    if (!domain) return;
    const confirmed = window.confirm(
      `¿Eliminar ${domain.domain}? Se quitará la conexión con Vercel. Si ya configuraste DNS, esos registros seguirán en tu proveedor y podés borrarlos manualmente.`,
    );
    if (!confirmed) return;

    setActionError('');
    setRemoving(true);
    try {
      const { data, error } = await authInvoke('admin-manage-domain', { action: 'remove' });
      if (error || !data?.success) {
        setActionError(await responseError(error, data, 'No se pudo eliminar el dominio.'));
        return;
      }
      setDomain(null);
      setInput('');
      showSuccess('Dominio eliminado correctamente');
    } catch (err) {
      setActionError(await describeFunctionError(err, 'No se pudo eliminar el dominio.'));
    } finally {
      setRemoving(false);
    }
  };

  const meta = domain ? statusMeta(domain.status) : null;
  const dnsRecords = domain?.dns_records || [];
  const challenges = domain?.challenges || [];

  const assistanceLines = ['Hola! Quiero contratar la configuración asistida de mi dominio propio en BiowebLink.'];
  const domainName = domain?.domain || input.trim();
  if (domainName) assistanceLines.push(`Dominio: ${domainName}`);
  if (dnsRecords.length > 0) {
    assistanceLines.push('', 'Registros DNS que muestra el panel:');
    for (const record of dnsRecords) assistanceLines.push(`- ${record.type} ${record.name} → ${record.value}`);
  }
  if (challenges.length > 0) {
    assistanceLines.push('', 'Registros de verificación:');
    for (const record of challenges) assistanceLines.push(`- ${record.type} ${record.name} → ${record.value}`);
  }
  assistanceLines.push('', '¿Me ayudan a configurarlo?');
  const assistanceLink = whatsappLink(assistanceLines.join('\n'));

  return (
    <Card className="shadow-[0_8px_30px_rgba(0,0,0,.05)]">
      <CardHeader>
        <CardTitle className="font-display flex items-center gap-2">
          <Globe className="h-5 w-5 text-primary" />
          Dominio propio
        </CardTitle>
        <CardDescription>
          Conectá el dominio que compraste para que tu página use tu marca en lugar de bioweblink.com.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <Alert variant="info">
          <Info className="h-4 w-4" />
          <AlertDescription className="pl-7">
            Acá podés registrar y verificar tu dominio. Cuando figure como verificado, tu página ya funciona en{' '}
            <span className="font-mono">tudominio.com</span>, <span className="font-mono">/bio</span>,{' '}
            <span className="font-mono">/reservas</span> y <span className="font-mono">/tienda</span> sin slug.
            Tus links actuales con slug siguen funcionando normalmente.
          </AlertDescription>
        </Alert>

        {actionError && (
          <Alert variant="destructive">
            <XCircle className="h-4 w-4" />
            <AlertDescription className="pl-7">{actionError}</AlertDescription>
          </Alert>
        )}

        {loading ? (
          <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Cargando tu dominio...
          </div>
        ) : loadError ? (
          <Alert variant="destructive">
            <XCircle className="h-4 w-4" />
            <AlertDescription className="flex flex-col gap-3 pl-7 sm:flex-row sm:items-center sm:justify-between">
              <span>{loadError}</span>
              <Button type="button" variant="outline" size="sm" onClick={() => void load()} className="gap-1.5">
                <RefreshCw className="h-3.5 w-3.5" />
                Reintentar
              </Button>
            </AlertDescription>
          </Alert>
        ) : !domain ? (
          <div className="space-y-3">
            <label htmlFor="custom-domain-input" className="text-sm font-medium text-foreground">
              Dominio comprado
            </label>
            <Input
              id="custom-domain-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !busy) {
                  e.preventDefault();
                  void handleAdd();
                }
              }}
              placeholder="tunegocio.com"
              className="h-12 rounded-xl"
              disabled={busy}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
            />
            <p className="text-xs text-muted-foreground">
              Escribí solo el dominio, sin https:// ni barra final. Si ponés www.tunegocio.com, lo normalizamos automáticamente.
              El dominio debe estar comprado y dado de alta en tu proveedor.
            </p>
            <Button
              type="button"
              onClick={() => void handleAdd()}
              disabled={busy}
              size="lg"
              className="w-full gap-1.5"
            >
              {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Globe className="h-4 w-4" />}
              {adding ? 'Agregando dominio...' : 'Agregar dominio'}
            </Button>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-base font-semibold">{domain.domain}</span>
                  {meta && (
                    <Badge variant={meta.variant} className="gap-1">
                      {meta.icon}
                      {meta.label}
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  Host principal: <span className="font-mono">www.{domain.domain}</span> ·{' '}
                  <span className="font-mono">{domain.domain}</span> redirige a www.
                </p>
              </div>
            </div>

            {domain.status === 'verified' ? (
              <Alert variant="success">
                <CheckCircle2 className="h-4 w-4" />
                <AlertDescription className="pl-7">
                  El dominio está verificado y activo. Tu página ya está disponible en{' '}
                  <a
                    href={domain.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono font-medium underline underline-offset-2"
                  >
                    {domain.url}
                  </a>{' '}
                  y también en las rutas <span className="font-mono">/bio</span>,{' '}
                  <span className="font-mono">/reservas</span> y <span className="font-mono">/tienda</span> sin slug.
                </AlertDescription>
              </Alert>
            ) : domain.status === 'error' ? (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription className="pl-7">
                  {domain.last_error || 'No pudimos confirmar el estado del dominio en Vercel. Reintentá la verificación.'}
                </AlertDescription>
              </Alert>
            ) : (
              <Alert variant="warning">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription className="pl-7">
                  {domain.last_error || 'El dominio todavía no está activo. Configurá los registros DNS y verificá.'}
                </AlertDescription>
              </Alert>
            )}

            <Separator />

            <div className="space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-foreground">1. Configurá los registros DNS</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Ingresá al panel de tu proveedor de dominio (donde lo compraste) y creá estos registros en la zona DNS.
                  <span className="font-medium text-foreground"> @</span> representa el dominio raíz o apex.
                </p>
              </div>
              {dnsRecords.length > 0 ? (
                <div className="space-y-2">
                  {dnsRecords.map((record, index) => (
                    <DnsRecordRow
                      key={`dns-${record.type}-${record.name}-${record.value}-${index}`}
                      record={record}
                      copyKey={`dns-${index}`}
                      copiedKey={copiedKey}
                      onCopy={(key, value) => void handleCopy(key, value)}
                    />
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">No hay registros DNS recomendados disponibles. Reintentá la verificación.</p>
              )}
              <p className="text-xs text-muted-foreground">
                Si tu proveedor pide un nombre completo para el registro raíz, usá <span className="font-mono">{domain.domain}</span>{' '}
                en lugar de <span className="font-mono">@</span>; para www, <span className="font-mono">www.{domain.domain}</span>.
              </p>
            </div>

            {challenges.length > 0 && (
              <div className="space-y-3">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">2. Verificá la propiedad del dominio</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Vercel pidió estos registros TXT para confirmar que el dominio es tuyo. Agregalos también en tu panel DNS.
                  </p>
                </div>
                <div className="space-y-2">
                  {challenges.map((record, index) => (
                    <DnsRecordRow
                      key={`challenge-${record.type}-${record.name}-${record.value}-${index}`}
                      record={record}
                      copyKey={`challenge-${index}`}
                      copiedKey={copiedKey}
                      onCopy={(key, value) => void handleCopy(key, value)}
                    />
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2 text-xs text-muted-foreground">
              <p>
                {challenges.length > 0 ? '3.' : '2.'} Cuando termines, tocá <span className="font-medium text-foreground">Verificar dominio</span>.
                La propagación DNS puede tardar desde unos minutos hasta 24–48 horas. Podés volver a verificar cuando quieras.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <Button
                type="button"
                onClick={() => void handleVerify()}
                disabled={busy}
                size="lg"
                className="flex-1 gap-1.5"
              >
                {verifying ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                {verifying ? 'Verificando...' : 'Verificar dominio'}
              </Button>
              <Button
                type="button"
                onClick={() => void handleRemove()}
                disabled={busy}
                variant="outline"
                size="lg"
                className="gap-1.5 text-destructive hover:text-destructive"
              >
                {removing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                {removing ? 'Eliminando...' : 'Eliminar dominio'}
              </Button>
            </div>

            <p className="text-xs text-muted-foreground">
              ¿El dominio ya está en uso en otro lado? Primero desvinculalo de cualquier proyecto anterior (por ejemplo, otra
              cuenta de Vercel o un hosting viejo) y volvé a intentar.
            </p>
          </div>
        )}

        {!loading && (
          <div className="rounded-xl border border-dashed bg-muted/20 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">¿No sabés configurar los registros DNS?</p>
                <p className="text-xs text-muted-foreground">
                  Podemos configurarlo por vos. Escribinos por WhatsApp y te pasamos una guía o lo hacemos nosotros.
                </p>
              </div>
              <Button asChild variant="outline" size="sm" className="shrink-0 gap-1.5">
                <a href={assistanceLink} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="h-3.5 w-3.5" />
                  Quiero que lo configuren por mí
                </a>
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
