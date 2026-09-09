-- Stores the visual editor document for each tenant.
create table if not exists public.tenant_site_pages (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  draft_data jsonb not null default '{}'::jsonb,
  published_data jsonb not null default '{}'::jsonb,
  published_at timestamptz,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tenant_site_pages_tenant_id_key unique (tenant_id),
  constraint tenant_site_pages_draft_data_object check (jsonb_typeof(draft_data) = 'object'),
  constraint tenant_site_pages_published_data_object check (jsonb_typeof(published_data) = 'object')
);

create index if not exists tenant_site_pages_updated_at_idx
  on public.tenant_site_pages (updated_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

alter table public.tenant_site_pages enable row level security;

drop policy if exists "Public can read published tenant sites" on public.tenant_site_pages;

drop policy if exists "Members can read tenant site drafts" on public.tenant_site_pages;
create policy "Members can read tenant site drafts"
  on public.tenant_site_pages
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.memberships
      where memberships.tenant_id = tenant_site_pages.tenant_id
        and memberships.profile_id = auth.uid()
        and memberships.status = 'ACTIVE'
    )
  );

drop trigger if exists set_tenant_site_pages_updated_at on public.tenant_site_pages;
create trigger set_tenant_site_pages_updated_at
  before update on public.tenant_site_pages
  for each row execute function public.set_updated_at();
