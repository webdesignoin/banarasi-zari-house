-- ============================================================================
-- Banarasi Zari House — Discount Categories Migration
-- Run this script in Supabase Dashboard -> SQL Editor
-- Safe to re-run (idempotent).
-- ============================================================================

-- 1. Create discount_categories table
create table if not exists public.discount_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  badge_label text not null,
  discount_type text not null check (discount_type in ('percentage', 'flat')),
  discount_value numeric(10, 2) not null check (discount_value > 0),
  constraint discount_categories_pct_range check (
    discount_type <> 'percentage' or discount_value < 100
  ),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Auto-update updated_at timestamp on changes
create or replace function public.set_discount_categories_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_discount_categories_updated_at on public.discount_categories;
create trigger trg_discount_categories_updated_at
  before update on public.discount_categories
  for each row
  execute function public.set_discount_categories_updated_at();

-- 3. Add nullable FK column on sarees + index (single FK ensures latest offer replaces previous)
alter table public.sarees
  add column if not exists discount_category_id uuid
  references public.discount_categories(id)
  on delete set null;

create index if not exists idx_sarees_discount_category_id
  on public.sarees(discount_category_id);

-- 4. Enable Row-Level Security (RLS)
alter table public.discount_categories enable row level security;

drop policy if exists "Public read discount categories" on public.discount_categories;
create policy "Public read discount categories"
  on public.discount_categories
  for select
  using (true);

drop policy if exists "Admins insert discount categories" on public.discount_categories;
create policy "Admins insert discount categories"
  on public.discount_categories
  for insert
  with check (
    exists (
      select 1 from public.profiles
      where profiles.auth_user_id = (select auth.uid())
        and profiles.is_admin = true
    )
  );

drop policy if exists "Admins update discount categories" on public.discount_categories;
create policy "Admins update discount categories"
  on public.discount_categories
  for update
  using (
    exists (
      select 1 from public.profiles
      where profiles.auth_user_id = (select auth.uid())
        and profiles.is_admin = true
    )
  )
  with check (
    exists (
      select 1 from public.profiles
      where profiles.auth_user_id = (select auth.uid())
        and profiles.is_admin = true
    )
  );

drop policy if exists "Admins delete discount categories" on public.discount_categories;
create policy "Admins delete discount categories"
  on public.discount_categories
  for delete
  using (
    exists (
      select 1 from public.profiles
      where profiles.auth_user_id = (select auth.uid())
        and profiles.is_admin = true
    )
  );

-- 5. Create/update 'Heritage Offer' at 15% OFF and apply it to all sarees
--    Always derives base price from greatest(original_price, price) so discounts never compound.
do $$
declare
  v_cat_id uuid;
begin
  insert into public.discount_categories (name, badge_label, discount_type, discount_value, is_active)
  values ('Heritage Offer', 'Heritage Offer', 'percentage', 15, true)
  on conflict (name) do update
    set badge_label = excluded.badge_label,
        discount_type = 'percentage',
        discount_value = 15,
        is_active = true
  returning id into v_cat_id;

  update public.sarees
  set original_price = case
        when original_price is not null and original_price > price then round(original_price)
        else round(price)
      end,
      price = round(
        (case
          when original_price is not null and original_price > price then original_price
          else price
        end) * 0.85
      ),
      discount_category_id = v_cat_id
  where is_active is not false
    and price > 0;
end $$;
