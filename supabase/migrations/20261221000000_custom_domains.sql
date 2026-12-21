-- ============================================================================
-- Dominios propios por negocio (etapa 1: alta y verificación del dominio).
--
-- Un negocio puede registrar un dominio comprado por fuera. La fila guarda
-- solo el dominio normalizado (sin www), el estado de verificación, los
-- registros DNS que Vercel recomienda y el desafío TXT de propiedad (si hizo
-- falta). La gestión se hace exclusivamente desde la Edge Function
-- admin-manage-domain con service_role; el cliente no lee ni escribe la tabla
-- directamente, por eso RLS queda activo sin políticas públicas.
--
-- La activación del enrutamiento por dominio (/, /bio, /reservas, /tienda sin
-- slug) se hace en una etapa posterior usando solo filas con status='verified'.
-- ============================================================================

create table if not exists public.custom_domains (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null unique references public.businesses(id) on delete cascade,
  domain text not null unique,
  status text not null default 'pending' check (status in ('pending', 'verified', 'error')),
  dns_records jsonb not null default '[]'::jsonb,
  challenges jsonb not null default '[]'::jsonb,
  last_error text,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint custom_domains_domain_normalized check (
    domain = lower(domain)
    and domain not like 'www.%'
    and domain not like '%.'
  )
);

create index if not exists custom_domains_status_idx
  on public.custom_domains (status);

alter table public.custom_domains enable row level security;

revoke all on table public.custom_domains from anon, authenticated;
grant select, insert, update, delete on table public.custom_domains to service_role;

comment on table public.custom_domains is
  'Dominio propio de un negocio (uno por negocio), alta y verificación gestionadas por admin-manage-domain.';
comment on column public.custom_domains.domain is
  'Dominio base normalizado en minúsculas, sin www, sin protocolo y sin ruta.';
comment on column public.custom_domains.dns_records is
  'Registros DNS recomendados por Vercel para el apex y www: [{type,name,value}].';
comment on column public.custom_domains.challenges is
  'Desafíos TXT de verificación de propiedad devueltos por Vercel: [{type,name,value}].';
