-- ============================================================================
-- Dominios propios por negocio (etapa 2: resolver dominio -> negocio).
--
-- La tabla custom_domains sigue sin acceso publico (RLS sin politicas). Esta
-- vista expone SOLO la relacion minima dominio verificado -> slug de negocio
-- activo, para que la app y el middleware de Vercel puedan resolver el tenant
-- cuando la visita entra por www.tudominio.com.
--
-- Solo incluye filas con status='verified': un dominio pendiente, con error o
-- eliminado nunca enruta trafico.
-- ============================================================================

drop view if exists public.public_custom_domains;

create view public.public_custom_domains as
  select
    cd.domain,
    b.slug
  from public.custom_domains cd
  join public.businesses b on b.id = cd.business_id
  where cd.status = 'verified'
    and b.is_active = true;

revoke all on public.public_custom_domains from public, anon, authenticated;
grant select on public.public_custom_domains to anon, authenticated;

comment on view public.public_custom_domains is
  'Relacion publica dominio verificado -> slug de negocio activo, usada para enrutar dominios propios.';
