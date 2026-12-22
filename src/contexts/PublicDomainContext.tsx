import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { supabase } from '../lib/supabase';

type PublicDomainState =
  | { status: 'loading' }
  | { status: 'platform' }
  | { status: 'custom'; slug: string }
  | { status: 'not_found' };

interface PublicDomainContextType {
  loading: boolean;
  isCustomDomain: boolean;
  slug: string | null;
  notFound: boolean;
}

const PublicDomainContext = createContext<PublicDomainContextType>({
  loading: false,
  isCustomDomain: false,
  slug: null,
  notFound: false,
});

function normalizeHost(hostname: string) {
  return hostname.trim().toLowerCase().replace(/\.+$/, '').replace(/^www\./, '');
}

export function isPlatformHost(hostname: string) {
  const host = hostname.trim().toLowerCase().replace(/\.+$/, '');
  if (!host) return true;
  if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '::1') return true;
  if (host.endsWith('.local')) return true;
  if (/^[0-9.]+$/.test(host) || host.includes(':')) return true;
  if (host === 'bioweblink.com' || host.endsWith('.bioweblink.com')) return true;
  if (host === 'bioweblink.app' || host.endsWith('.bioweblink.app')) return true;
  if (host.endsWith('.vercel.app')) return true;
  return false;
}

export function publicPath(isCustomDomain: boolean, basePath: string, slug?: string | null) {
  const path = basePath.startsWith('/') ? basePath : `/${basePath}`;
  if (isCustomDomain) return path;
  if (!slug) return path;
  return `${path}/${encodeURIComponent(slug)}`;
}

export function PublicDomainProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PublicDomainState>(() => {
    if (typeof window === 'undefined') return { status: 'platform' };
    return isPlatformHost(window.location.hostname) ? { status: 'platform' } : { status: 'loading' };
  });

  useEffect(() => {
    if (state.status !== 'loading') return;

    let active = true;
    const domain = normalizeHost(window.location.hostname);

    (async () => {
      try {
        const { data, error } = await supabase
          .from('public_custom_domains')
          .select('slug')
          .eq('domain', domain)
          .maybeSingle();
        if (!active) return;
        if (error) {
          setState({ status: 'not_found' });
          return;
        }
        const slug = (data as { slug?: string } | null)?.slug;
        setState(slug ? { status: 'custom', slug } : { status: 'not_found' });
      } catch {
        if (active) setState({ status: 'not_found' });
      }
    })();

    return () => {
      active = false;
    };
  }, [state.status]);

  const value: PublicDomainContextType = {
    loading: state.status === 'loading',
    isCustomDomain: state.status === 'custom',
    slug: state.status === 'custom' ? state.slug : null,
    notFound: state.status === 'not_found',
  };

  return <PublicDomainContext.Provider value={value}>{children}</PublicDomainContext.Provider>;
}

export function usePublicDomain(): PublicDomainContextType {
  return useContext(PublicDomainContext);
}
