alter table public.tenant_site_pages
  add column if not exists revision bigint not null default 0,
  add column if not exists published_by uuid references public.profiles(id) on delete set null;

create index if not exists tenant_site_pages_revision_idx
  on public.tenant_site_pages (tenant_id, revision);
