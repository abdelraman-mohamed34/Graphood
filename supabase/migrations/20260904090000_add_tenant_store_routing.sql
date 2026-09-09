-- Public storefront lookup fields and access policy.
alter table public.tenants
  add column if not exists custom_domain text;

create unique index if not exists tenants_slug_idx on public.tenants (slug);
create index if not exists tenants_custom_domain_idx on public.tenants (custom_domain)
  where custom_domain is not null;

alter table public.tenants enable row level security;

alter table public.tenants
  add column if not exists slug_changed_at timestamptz;

create or replace function public.set_tenant_slug_changed_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.slug is distinct from old.slug then
    if old.slug_changed_at is not null and now() < old.slug_changed_at + interval '14 days' then
      raise exception 'tenant slug can only be changed every 14 days' using errcode = 'P0001';
    end if;
    new.slug_changed_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists tenants_slug_changed_at on public.tenants;
create trigger tenants_slug_changed_at
before update of slug on public.tenants
for each row execute function public.set_tenant_slug_changed_at();

drop policy if exists "Public can read active tenant storefronts" on public.tenants;
create policy "Public can read active tenant storefronts"
  on public.tenants
  for select
  to anon, authenticated
  using (status = 'ACTIVE');
