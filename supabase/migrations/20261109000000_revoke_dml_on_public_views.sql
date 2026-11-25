-- Revoca escrituras directas (INSERT/UPDATE/DELETE) sobre las vistas publicas.
-- Conserva SELECT para PUBLIC, anon y authenticated.

REVOKE INSERT, UPDATE, DELETE
ON TABLE public.public_bio_profiles, public.public_businesses
FROM PUBLIC, anon, authenticated;
