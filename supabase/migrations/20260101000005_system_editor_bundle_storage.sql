-- Store immutable System editor bundles and their generated stylesheets in a
-- private Supabase Storage bucket. Uploads are performed by Graphood's
-- service-role API after the System owner has been authenticated.

INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES (
  'system-bundles',
  'system-bundles',
  false,
  20971520,
  ARRAY[
    'application/javascript',
    'text/javascript',
    'application/x-javascript',
    'text/css'
  ]::text[]
)
ON CONFLICT (id) DO UPDATE
SET
  name = EXCLUDED.name,
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Keep the bucket server-managed. The API uses the service-role client, which
-- bypasses these policies; browser users receive only short-lived signed URLs.
DROP POLICY IF EXISTS "System bundles are server managed" ON storage.objects;

CREATE POLICY "System bundles are server managed"
ON storage.objects
FOR ALL
TO authenticated, anon
USING (false)
WITH CHECK (false);

