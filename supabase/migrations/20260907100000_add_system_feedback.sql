create table if not exists public.system_reviews (
  id uuid primary key default gen_random_uuid(),
  system_id uuid not null references public.systems(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text not null check (char_length(comment) between 1 and 2000),
  is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (system_id, profile_id)
);

create table if not exists public.system_likes (
  system_id uuid not null references public.systems(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (system_id, profile_id)
);

create index if not exists system_reviews_system_id_created_at_idx
  on public.system_reviews (system_id, created_at desc)
  where is_visible = true;
create index if not exists system_likes_system_id_idx on public.system_likes (system_id);

alter table public.system_reviews enable row level security;
alter table public.system_likes enable row level security;

drop policy if exists "Anyone can read visible system reviews" on public.system_reviews;
create policy "Anyone can read visible system reviews"
  on public.system_reviews for select to anon, authenticated using (is_visible = true);
drop policy if exists "Users can manage their own system review" on public.system_reviews;
create policy "Users can manage their own system review"
  on public.system_reviews for all to authenticated
  using (
    profile_id = auth.uid()
    and exists (
      select 1 from public.orders o
      where o.profile_id = auth.uid()
        and o.system_id = system_reviews.system_id
        and o.status = 'PAID'
    )
  )
  with check (
    profile_id = auth.uid()
    and exists (
      select 1 from public.orders o
      where o.profile_id = auth.uid()
        and o.system_id = system_reviews.system_id
        and o.status = 'PAID'
    )
  );
drop policy if exists "Authenticated users can read system likes" on public.system_likes;
create policy "Authenticated users can read system likes"
  on public.system_likes for select to anon, authenticated using (true);
drop policy if exists "Users can manage their own system like" on public.system_likes;
create policy "Users can manage their own system like"
  on public.system_likes for all to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());
