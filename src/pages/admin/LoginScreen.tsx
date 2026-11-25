import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { saveLoginSession } from '../../lib/admin-session';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Card, CardContent } from '../../components/ui/card';
import { Alert, AlertDescription } from '../../components/ui/alert';

type FunctionErrorInfo = {
  reason: string | null;
  status: number | null;
};

async function getFunctionErrorInfo(error: unknown): Promise<FunctionErrorInfo> {
  const context = (error as { context?: Response } | null)?.context;
  if (!context) return { reason: null, status: null };
  try {
    const payload = (await context.clone().json()) as { reason?: unknown };
    return {
      reason: typeof payload.reason === 'string' ? payload.reason : null,
      status: context.status,
    };
  } catch {
    return { reason: null, status: context.status };
  }
}

export function LoginScreen({ onLogin }: { onLogin: (email: string, token: string) => void }) {
  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const cleanEmail = email.trim().toLowerCase();
    try {
      const { data, error: fnError } = await supabase.functions.invoke('admin-login', {
        body: { email: cleanEmail, password },
      });
      if (fnError || !data?.success) {
        const errorInfo = await getFunctionErrorInfo(fnError);
        const reason = data?.reason ?? errorInfo.reason;
        if (reason === 'suspended') {
          setError('Tu cuenta está suspendida. Contactá a BiowebLink para más información.');
        } else if (errorInfo.status !== null && errorInfo.status >= 500) {
          setError('Error interno. Intentá nuevamente.');
        } else {
          setError('Email o contraseña incorrectos');
        }
      } else {
        saveLoginSession({
          email: cleanEmail,
          token: data.token,
          name: data.name || '',
          businessId: data.business_id,
          trialEndsAt: data.trial_ends_at,
          // Si la clave sigue siendo la temporal de la invitacion, el panel
          // muestra el cambio obligatorio antes de dejar entrar.
          mustChangePassword: data.must_change_password === true,
        });
        onLogin(cleanEmail, data.token);
      }
    } catch {
      setError('Error al conectar con el servidor');
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    const cleanEmail = email.trim().toLowerCase();
    try {
      // La respuesta se ignera a proposito. Se usa para forzar el error de
      // red si la invocacion falla, no para leer ningun campo.
      await supabase.functions.invoke('admin-forgot-password', {
        body: { email: cleanEmail },
      });

      // La contrasena temporal nunca se muestra en pantalla: solo llega por
      // mail. Mostrarla aca permitiria que cualquiera la vea escribiendo el
      // mail de otro, y ademas queda feo.
      //
      // No se chequea data.not_found ni ningun otro campo para armar un
      // mensaje por caso: la funcion siempre responde {sent:true}, y aunque
      // devolviera algo distinto, diferenciar aca "ese email no existe" de
      // "no pudimos enviarlo" es una enumeracion de cuentas gratis.
      setSuccess('Si ese email esta registrado, te enviamos una contraseña temporal. Revisá tu bandeja de entrada.');
    } catch {
      setError('Error al enviar el email. Intentá de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4 dark:bg-gray-950">
      <div className="w-full max-w-md">
        <div className="mb-12 text-center">
          <h1 className="text-3xl font-display text-foreground">
            {mode === 'login' ? 'Bienvenido' : 'Recuperar contraseña'}
          </h1>
          <p className="mt-3 text-sm text-foreground/70">
            {mode === 'login' ? 'Ingresá a tu panel de administración' : 'Te enviamos una contraseña temporal por email'}
          </p>
        </div>

        <Card className="border-0 shadow-premium-lg">
          <CardContent className="p-10">
            {error && (
              <Alert variant="destructive" className="mb-6">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            {success && (
              <Alert variant="success" className="mb-6">
                <AlertDescription>{success}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={mode === 'login' ? handleLogin : handleForgot} className="space-y-6">
              <div className="space-y-2.5">
                <label className="text-sm font-medium text-foreground">Email</label>
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required
                  placeholder="admin@email.com" className="h-13 text-base" />
              </div>

              {mode === 'login' && (
                <div className="space-y-2.5">
                  <label className="text-sm font-medium text-foreground">Contraseña</label>
                  <div className="relative">
                    <Input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      placeholder="••••••••"
                      className="h-13 pr-12 text-base"
                    />
                    <button type="button" onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors duration-200">
                      {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                  <div className="text-right">
                    <button type="button" onClick={() => { setMode('forgot'); setError(''); setSuccess(''); }}
                      className="text-sm text-primary hover:underline transition-colors duration-200">
                      ¿Olvidaste tu contraseña?
                    </button>
                  </div>
                </div>
              )}

              <Button type="submit" disabled={loading} size="lg" className="w-full h-14 py-6 text-base">
                {loading
                  ? (mode === 'login' ? 'Ingresando...' : 'Enviando...')
                  : (mode === 'login' ? 'Ingresar' : 'Enviar contraseña temporal')}
              </Button>
            </form>

            {mode === 'forgot' && (
              <div className="mt-6 text-center">
                <button onClick={() => { setMode('login'); setError(''); setSuccess(''); }}
                  className="text-sm font-medium text-primary hover:underline transition-colors duration-200">
                  ← Volver al login
                </button>
              </div>
            )}
          </CardContent>
        </Card>
        <p className="mt-8 text-center text-base font-bold text-foreground/60">by BiowebLink</p>
      </div>
    </div>
  );
}