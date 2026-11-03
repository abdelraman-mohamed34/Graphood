-- Harden tenant site RLS so browser access matches the server permission model.
-- The application actions remain the primary authorization boundary; these
-- policies prevent direct PostgREST writes from bypassing that boundary.

DROP POLICY IF EXISTS tenant_site_pages_select_policy ON public.tenant_site_pages;
DROP POLICY IF EXISTS tenant_site_pages_insert_policy ON public.tenant_site_pages;
DROP POLICY IF EXISTS tenant_site_pages_update_policy ON public.tenant_site_pages;
DROP POLICY IF EXISTS tenant_site_pages_delete_policy ON public.tenant_site_pages;

CREATE POLICY tenant_site_pages_select_policy ON public.tenant_site_pages
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.memberships m
      WHERE m.tenant_id = tenant_site_pages.tenant_id
        AND m.profile_id = auth.uid()
        AND m.status = 'ACTIVE'
        AND (
          m.role IN ('OWNER', 'ADMIN', 'STAFF')
          OR 'dashboard.read' = ANY(COALESCE(m.permissions, ARRAY[]::text[]))
        )
    )
  );

CREATE POLICY tenant_site_pages_insert_policy ON public.tenant_site_pages
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.memberships m
      WHERE m.tenant_id = tenant_site_pages.tenant_id
        AND m.profile_id = auth.uid()
        AND m.status = 'ACTIVE'
        AND (
          m.role IN ('OWNER', 'ADMIN')
          OR 'tenant.manage' = ANY(COALESCE(m.permissions, ARRAY[]::text[]))
        )
    )
  );

CREATE POLICY tenant_site_pages_update_policy ON public.tenant_site_pages
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1
      FROM public.memberships m
      WHERE m.tenant_id = tenant_site_pages.tenant_id
        AND m.profile_id = auth.uid()
        AND m.status = 'ACTIVE'
        AND (
          m.role IN ('OWNER', 'ADMIN')
          OR 'tenant.manage' = ANY(COALESCE(m.permissions, ARRAY[]::text[]))
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.memberships m
      WHERE m.tenant_id = tenant_site_pages.tenant_id
        AND m.profile_id = auth.uid()
        AND m.status = 'ACTIVE'
        AND (
          m.role IN ('OWNER', 'ADMIN')
          OR 'tenant.manage' = ANY(COALESCE(m.permissions, ARRAY[]::text[]))
        )
    )
  );

CREATE POLICY tenant_site_pages_delete_policy ON public.tenant_site_pages
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1
      FROM public.memberships m
      WHERE m.tenant_id = tenant_site_pages.tenant_id
        AND m.profile_id = auth.uid()
        AND m.status = 'ACTIVE'
        AND (
          m.role IN ('OWNER', 'ADMIN')
          OR 'tenant.manage' = ANY(COALESCE(m.permissions, ARRAY[]::text[]))
        )
    )
  );

ALTER TABLE public.tenant_site_pages
  DROP CONSTRAINT IF EXISTS tenant_site_pages_path_length_check,
  ADD CONSTRAINT tenant_site_pages_path_length_check CHECK (char_length(path) <= 200);
