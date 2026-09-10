-- Stores the validated Graphood block registry independently for each tenant.
create table if not exists public.tenant_block_schemas (
  tenant_id uuid primary key references public.tenants(id) on delete cascade,
  schema jsonb not null default '[]'::jsonb,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tenant_block_schemas_schema_array
    check (jsonb_typeof(schema) = 'array')
);

alter table public.tenant_block_schemas enable row level security;

drop policy if exists "Public can read active tenant block schemas"
  on public.tenant_block_schemas;
create policy "Public can read active tenant block schemas"
  on public.tenant_block_schemas
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.tenants
      where tenants.id = tenant_block_schemas.tenant_id
        and tenants.status = 'ACTIVE'
    )
  );

drop policy if exists "Tenant managers can manage block schemas"
  on public.tenant_block_schemas;
create policy "Tenant managers can manage block schemas"
  on public.tenant_block_schemas
  for all
  to authenticated
  using (
    exists (
      select 1
      from public.memberships
      where memberships.tenant_id = tenant_block_schemas.tenant_id
        and memberships.profile_id = auth.uid()
        and memberships.status = 'ACTIVE'
        and (
          memberships.role in ('OWNER', 'ADMIN')
          or 'tenant.manage' = any(coalesce(memberships.permissions, '{}'::text[]))
        )
    )
  )
  with check (
    exists (
      select 1
      from public.memberships
      where memberships.tenant_id = tenant_block_schemas.tenant_id
        and memberships.profile_id = auth.uid()
        and memberships.status = 'ACTIVE'
        and (
          memberships.role in ('OWNER', 'ADMIN')
          or 'tenant.manage' = any(coalesce(memberships.permissions, '{}'::text[]))
        )
    )
  );

drop trigger if exists set_tenant_block_schemas_updated_at
  on public.tenant_block_schemas;
create trigger set_tenant_block_schemas_updated_at
  before update on public.tenant_block_schemas
  for each row execute function public.set_updated_at();
