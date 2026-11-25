-- ============================================================================
-- CIERRE DE ESCRITURA PUBLICA EN VISTAS PUBLICAS
--
-- Auditoria 6: public_bio_profiles y public_businesses son vistas
-- autoactualizables, sin security_invoker, propiedad de postgres (BYPASSRLS).
-- anon y authenticated conservan privilegios de escritura por los default
-- privileges de public, lo que permite escribir las tablas base saltando RLS.
--
-- Esta migracion revoca todos los privilegios no-SELECT en estas dos vistas
-- y conserva SELECT. No toca security_invoker, tablas base, otras vistas,
-- service_role ni default privileges.
--
-- Nota: MAINTAIN requiere PostgreSQL 17+.
-- ============================================================================

REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN
ON public.public_bio_profiles, public.public_businesses
FROM anon, authenticated;

-- Verificacion posterior: falla si quedo algun privilegio no-SELECT o si se perdio SELECT.
DO $$
DECLARE
  v_view text;
  v_role text;
  v_priv text;
BEGIN
  FOREACH v_view IN ARRAY ARRAY[
    'public.public_bio_profiles',
    'public.public_businesses'
  ] LOOP
    FOREACH v_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
      FOREACH v_priv IN ARRAY ARRAY[
        'INSERT', 'UPDATE', 'DELETE',
        'TRUNCATE', 'REFERENCES', 'TRIGGER', 'MAINTAIN'
      ] LOOP
        IF has_table_privilege(v_role::name, v_view, v_priv) THEN
          RAISE EXCEPTION
            'Privilegio % todavia otorgado a % sobre %',
            v_priv, v_role, v_view;
        END IF;
      END LOOP;

      IF NOT has_table_privilege(v_role::name, v_view, 'SELECT') THEN
        RAISE EXCEPTION
          'Se perdio SELECT de % sobre %',
          v_role, v_view;
      END IF;
    END LOOP;
  END LOOP;
END
$$;
