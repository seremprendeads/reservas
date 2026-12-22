// Routing Middleware de Vercel. Corre ANTES del filesystem y del cache, asi que
// es la unica forma de interceptar "/": el rewrite de vercel.json no alcanza
// porque Vercel sirve dist/index.html desde el filesystem antes de aplicar
// rewrites. El matcher limita esto SOLO a la raiz; el resto de rutas las sigue
// resolviendo vercel.json.
//
// En la raiz de la plataforma se muestra la landing de "bioweblink". En la
// raiz de un dominio propio verificado se resuelve el slug desde la vista
// publica public_custom_domains (solo dominios verified) y se inyecta el SEO
// de ese negocio. Si el host no corresponde a un dominio verificado se sirve
// el HTML base sin SEO de negocio.
import { rewrite } from '@vercel/functions';

export const config = { matcher: ['/'] };

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || '';

function normalizeHost(hostname: string) {
  return hostname.trim().toLowerCase().replace(/\.+$/, '').replace(/^www\./, '');
}

function isPlatformHost(host: string) {
  if (!host) return true;
  if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '::1') return true;
  if (host.endsWith('.local')) return true;
  if (/^[0-9.]+$/.test(host) || host.includes(':')) return true;
  if (host === 'bioweblink.com' || host.endsWith('.bioweblink.com')) return true;
  if (host === 'bioweblink.app' || host.endsWith('.bioweblink.app')) return true;
  if (host.endsWith('.vercel.app')) return true;
  return false;
}

async function resolveCustomSlug(hostname: string): Promise<string | null> {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
  const domain = normalizeHost(hostname);
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/public_custom_domains?domain=eq.${encodeURIComponent(domain)}&select=slug`,
      {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
      },
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as { slug?: string }[];
    const slug = Array.isArray(rows) ? rows[0]?.slug : null;
    return typeof slug === 'string' && slug.trim() ? slug.trim() : null;
  } catch {
    return null;
  }
}

export default async function middleware(request: Request) {
  const url = new URL(request.url);
  const host = url.hostname.trim().toLowerCase().replace(/\.+$/, '');

  if (isPlatformHost(host)) {
    return rewrite(new URL('/api/seo?slug=bioweblink&path=/', url));
  }

  const customSlug = await resolveCustomSlug(host);
  if (!customSlug) {
    return rewrite(new URL('/api/seo?path=/', url));
  }

  const target = new URL('/api/seo', url);
  target.searchParams.set('slug', customSlug);
  target.searchParams.set('path', '/');
  target.searchParams.set('custom', '1');
  return rewrite(target);
}
