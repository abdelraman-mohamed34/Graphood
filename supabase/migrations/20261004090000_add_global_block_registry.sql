-- Phase 6a: Global Block Registry
-- Creates tables for marketplace-driven block system where creators register blocks via API

-- ============================================================================
-- 1. Global Blocks Table (Creator Registry)
-- ============================================================================

create table if not exists public.blocks (
  id uuid primary key default gen_random_uuid(),

  -- Creator identity
  creator_id uuid not null references auth.users(id) on delete cascade,
  creator_system_id uuid references public.systems(id) on delete set null,

  -- Block identity
  type text not null unique,  -- e.g., "TestimonialCarousel_v2"
  label text not null,
  description text,
  category text check (category in ('layout', 'content', 'form', 'media', 'other')),

  -- Schema definition (GraphoodBlockSchema format)
  schema jsonb not null,
  default_props jsonb not null default '{}'::jsonb,

  -- Component rendering (optional for Phase 6)
  component_code text,  -- Sandboxed React component as string
  preview_url text,     -- Screenshot/preview image URL

  -- Marketplace metadata
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'deprecated')),
  version text not null default '1.0.0',
  pricing_model text default 'free'
    check (pricing_model in ('free', 'one_time', 'subscription')),
  price_cents integer not null default 0 check (price_cents >= 0),

  -- Analytics
  install_count integer not null default 0 check (install_count >= 0),
  rating numeric(3,2) check (rating >= 0 and rating <= 5),

  -- Timestamps
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Constraints
  constraint blocks_schema_object check (jsonb_typeof(schema) = 'object'),
  constraint blocks_default_props_object check (jsonb_typeof(default_props) = 'object')
);

-- ============================================================================
-- 2. Tenant Enabled Blocks Table (Installation Tracking)
-- ============================================================================

create table if not exists public.tenant_enabled_blocks (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  block_id uuid not null references public.blocks(id) on delete cascade,

  -- Optional tenant customizations
  field_overrides jsonb default '{}'::jsonb,  -- Hide fields, change labels, etc.

  -- Timestamps
  installed_at timestamptz not null default now(),

  -- Constraints
  unique(tenant_id, block_id),
  constraint tenant_enabled_blocks_field_overrides_object
    check (jsonb_typeof(field_overrides) = 'object')
);

-- ============================================================================
-- 3. Indexes
-- ============================================================================

create index if not exists idx_blocks_status on public.blocks(status);
create index if not exists idx_blocks_category on public.blocks(category);
create index if not exists idx_blocks_creator_id on public.blocks(creator_id);
create index if not exists idx_blocks_creator_system_id on public.blocks(creator_system_id)
  where creator_system_id is not null;

create index if not exists idx_tenant_enabled_blocks_tenant
  on public.tenant_enabled_blocks(tenant_id);
create index if not exists idx_tenant_enabled_blocks_block
  on public.tenant_enabled_blocks(block_id);

-- ============================================================================
-- 4. Row Level Security
-- ============================================================================

alter table public.blocks enable row level security;
alter table public.tenant_enabled_blocks enable row level security;

-- Blocks: Public read for approved blocks
drop policy if exists "Public can read approved blocks" on public.blocks;
create policy "Public can read approved blocks"
  on public.blocks
  for select
  to anon, authenticated
  using (status = 'approved');

-- Blocks: Creators can read their own blocks (any status)
drop policy if exists "Creators can read their own blocks" on public.blocks;
create policy "Creators can read their own blocks"
  on public.blocks
  for select
  to authenticated
  using (creator_id = auth.uid());

-- Blocks: Creators can insert new blocks (pending status)
drop policy if exists "Creators can create blocks" on public.blocks;
create policy "Creators can create blocks"
  on public.blocks
  for insert
  to authenticated
  with check (
    creator_id = auth.uid()
    and status = 'pending'
  );

-- Blocks: Creators can update their own pending blocks
drop policy if exists "Creators can update their pending blocks" on public.blocks;
create policy "Creators can update their pending blocks"
  on public.blocks
  for update
  to authenticated
  using (creator_id = auth.uid() and status = 'pending')
  with check (creator_id = auth.uid() and status = 'pending');

-- Tenant Enabled Blocks: Tenants can read their installations
drop policy if exists "Tenants can read their enabled blocks" on public.tenant_enabled_blocks;
create policy "Tenants can read their enabled blocks"
  on public.tenant_enabled_blocks
  for select
  to authenticated
  using (
    exists (
      select 1 from public.memberships
      where memberships.tenant_id = tenant_enabled_blocks.tenant_id
        and memberships.profile_id = auth.uid()
        and memberships.status = 'ACTIVE'
    )
  );

-- Tenant Enabled Blocks: Tenant managers can install/uninstall blocks
drop policy if exists "Tenant managers can manage enabled blocks" on public.tenant_enabled_blocks;
create policy "Tenant managers can manage enabled blocks"
  on public.tenant_enabled_blocks
  for all
  to authenticated
  using (
    exists (
      select 1 from public.memberships
      where memberships.tenant_id = tenant_enabled_blocks.tenant_id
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
      select 1 from public.memberships
      where memberships.tenant_id = tenant_enabled_blocks.tenant_id
        and memberships.profile_id = auth.uid()
        and memberships.status = 'ACTIVE'
        and (
          memberships.role in ('OWNER', 'ADMIN')
          or 'tenant.manage' = any(coalesce(memberships.permissions, '{}'::text[]))
        )
    )
  );

-- ============================================================================
-- 5. Triggers
-- ============================================================================

drop trigger if exists set_blocks_updated_at on public.blocks;
create trigger set_blocks_updated_at
  before update on public.blocks
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 6. Helper Functions
-- ============================================================================

-- Increment install count when a block is enabled
create or replace function public.increment_block_install_count()
returns trigger
language plpgsql
security definer
as $$
begin
  update public.blocks
  set install_count = install_count + 1
  where id = new.block_id;
  return new;
end;
$$;

drop trigger if exists increment_block_install_count_trigger on public.tenant_enabled_blocks;
create trigger increment_block_install_count_trigger
  after insert on public.tenant_enabled_blocks
  for each row execute function public.increment_block_install_count();

-- Decrement install count when a block is disabled
create or replace function public.decrement_block_install_count()
returns trigger
language plpgsql
security definer
as $$
begin
  update public.blocks
  set install_count = greatest(0, install_count - 1)
  where id = old.block_id;
  return old;
end;
$$;

drop trigger if exists decrement_block_install_count_trigger on public.tenant_enabled_blocks;
create trigger decrement_block_install_count_trigger
  after delete on public.tenant_enabled_blocks
  for each row execute function public.decrement_block_install_count();
