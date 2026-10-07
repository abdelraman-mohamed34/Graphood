-- Migration: Move from single-tenant site to multi-page architecture
-- This allows each tenant to have multiple editable pages

-- Create function to automatically update updated_at column
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create new tenant_site_pages table
CREATE TABLE public.tenant_site_pages (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  path text NOT NULL,
  draft_content jsonb NOT NULL DEFAULT '{"root": {}, "content": []}'::jsonb,
  published_content jsonb,
  published_at timestamp with time zone,
  published_by uuid,
  updated_by uuid NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),

  CONSTRAINT tenant_site_pages_pkey PRIMARY KEY (id),
  CONSTRAINT tenant_site_pages_tenant_path_unique UNIQUE (tenant_id, path),
  CONSTRAINT tenant_site_pages_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT tenant_site_pages_published_by_fkey FOREIGN KEY (published_by) REFERENCES public.profiles(id),
  CONSTRAINT tenant_site_pages_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.profiles(id),
  CONSTRAINT tenant_site_pages_path_check CHECK (path ~ '^/[a-z0-9/_-]*$')
);

-- Create indexes for performance
CREATE INDEX idx_tenant_site_pages_tenant_id ON public.tenant_site_pages(tenant_id);
CREATE INDEX idx_tenant_site_pages_path ON public.tenant_site_pages(tenant_id, path);
CREATE INDEX idx_tenant_site_pages_published ON public.tenant_site_pages(tenant_id) WHERE published_at IS NOT NULL;

-- Migrate existing data from tenant_sites to tenant_site_pages
-- Each existing tenant site becomes a home page "/"
INSERT INTO public.tenant_site_pages (
  tenant_id,
  path,
  draft_content,
  published_content,
  published_at,
  published_by,
  updated_by,
  created_at,
  updated_at
)
SELECT
  tenant_id,
  '/' as path,
  draft_content,
  published_content,
  published_at,
  published_by,
  COALESCE(updated_by, published_by) as updated_by,
  created_at,
  updated_at
FROM public.tenant_sites
WHERE tenant_id IS NOT NULL;

-- Drop old tenant_sites table
-- Keep this commented for safety during alpha - uncomment after verifying migration
-- DROP TABLE public.tenant_sites;

-- Enable RLS
ALTER TABLE public.tenant_site_pages ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Users can read pages for tenants they are members of
CREATE POLICY tenant_site_pages_select_policy ON public.tenant_site_pages
  FOR SELECT
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.memberships WHERE profile_id = auth.uid()
    )
  );

-- RLS Policy: Users with tenant.manage permission can insert/update/delete pages
CREATE POLICY tenant_site_pages_insert_policy ON public.tenant_site_pages
  FOR INSERT
  WITH CHECK (
    tenant_id IN (
      SELECT m.tenant_id
      FROM public.memberships m
      WHERE m.profile_id = auth.uid()
        AND m.role IN ('OWNER', 'ADMIN', 'STAFF')
    )
  );

CREATE POLICY tenant_site_pages_update_policy ON public.tenant_site_pages
  FOR UPDATE
  USING (
    tenant_id IN (
      SELECT m.tenant_id
      FROM public.memberships m
      WHERE m.profile_id = auth.uid()
        AND m.role IN ('OWNER', 'ADMIN', 'STAFF')
    )
  );

CREATE POLICY tenant_site_pages_delete_policy ON public.tenant_site_pages
  FOR DELETE
  USING (
    tenant_id IN (
      SELECT m.tenant_id
      FROM public.memberships m
      WHERE m.profile_id = auth.uid()
        AND m.role IN ('OWNER', 'ADMIN')
    )
  );

-- Add updated_at trigger
CREATE TRIGGER set_tenant_site_pages_updated_at
  BEFORE UPDATE ON public.tenant_site_pages
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
