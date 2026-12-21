-- MyBrain · Ropa: marcas, categorías personalizables, tiendas físicas y marcas recomendadas.
-- Todo es por usuario (RLS con auth.uid()). Solo añade tablas nuevas; no toca nada existente.

-- Categorías: cada persona tiene las suyas
create table if not exists public.pml_dim_fashion_category (
  id_category uuid primary key default gen_random_uuid(),
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ds_name text not null check (length(trim(ds_name)) between 1 and 40),
  ds_color text not null default 'rosa' check (ds_color in ('rosa', 'lavanda', 'salvia', 'mantequilla', 'cielo', 'melocoton', 'menta', 'malva')),
  nu_order int not null default 0,
  dt_created timestamptz not null default now()
);
create unique index if not exists ux_fashion_category_user_name on public.pml_dim_fashion_category (id_user, lower(ds_name));
comment on table public.pml_dim_fashion_category is 'Ropa: categorías de marcas, personalizables por usuario';

-- Marcas
create table if not exists public.pml_dim_fashion_brand (
  id_brand uuid primary key default gen_random_uuid(),
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ds_name text not null check (length(trim(ds_name)) between 1 and 80),
  -- Uno o dos tramos seguidos: "Medio" o "Bajo / Medio"
  ds_price_tiers text[] not null default '{}' check (ds_price_tiers <@ array['bajo', 'medio', 'alto']),
  ds_note text,
  ds_url text,
  dt_created timestamptz not null default now(),
  dt_updated timestamptz not null default now()
);
create unique index if not exists ux_fashion_brand_user_name on public.pml_dim_fashion_brand (id_user, lower(ds_name));
comment on table public.pml_dim_fashion_brand is 'Ropa: marcas guardadas por el usuario';

create table if not exists public.pml_rel_fashion_brand_category (
  id_brand uuid not null references public.pml_dim_fashion_brand(id_brand) on delete cascade,
  id_category uuid not null references public.pml_dim_fashion_category(id_category) on delete cascade,
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (id_brand, id_category)
);
create index if not exists ix_fashion_brand_category_category on public.pml_rel_fashion_brand_category (id_category);
create index if not exists ix_fashion_brand_category_user on public.pml_rel_fashion_brand_category (id_user);

-- Tiendas físicas (una marca puede tener varias)
create table if not exists public.pml_dim_fashion_store (
  id_store uuid primary key default gen_random_uuid(),
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id_brand uuid not null references public.pml_dim_fashion_brand(id_brand) on delete cascade,
  ds_address text,
  ds_city text not null check (length(trim(ds_city)) > 0),
  ds_country_code text not null default 'ES' check (ds_country_code ~ '^[A-Z]{2}$'),
  ds_place_id text,
  ft_latitude double precision check (ft_latitude between -90 and 90),
  ft_longitude double precision check (ft_longitude between -180 and 180),
  -- Última vez que se buscó la dirección en Google (para no repetir la búsqueda si no aparece)
  dt_geocoded timestamptz,
  ds_note text,
  dt_created timestamptz not null default now(),
  check ((ft_latitude is null) = (ft_longitude is null))
);
create index if not exists ix_fashion_store_brand on public.pml_dim_fashion_store (id_brand);
create index if not exists ix_fashion_store_user on public.pml_dim_fashion_store (id_user);
comment on table public.pml_dim_fashion_store is 'Ropa: tiendas físicas de cada marca';

-- Marcas recomendadas por la IA (se guardan para no repetirlas)
create table if not exists public.pml_dim_fashion_suggestion (
  id_suggestion uuid primary key default gen_random_uuid(),
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ds_name text not null check (length(trim(ds_name)) between 1 and 80),
  ds_reason text,
  ds_url text not null,
  ds_price_tiers text[] not null default '{}' check (ds_price_tiers <@ array['bajo', 'medio', 'alto']),
  js_categories jsonb not null default '[]'::jsonb,
  ds_city text,
  ds_address text,
  ds_status text not null default 'new' check (ds_status in ('new', 'saved', 'dismissed')),
  dt_created timestamptz not null default now()
);
create unique index if not exists ux_fashion_suggestion_user_name on public.pml_dim_fashion_suggestion (id_user, lower(ds_name));

-- Usos de la IA: sirve para el límite diario. Se puede añadir y leer, pero no borrar ni editar.
create table if not exists public.pml_log_fashion_ai (
  id_log uuid primary key default gen_random_uuid(),
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ds_kind text not null check (ds_kind in ('suggest', 'parse')),
  dt_created timestamptz not null default now()
);
create index if not exists ix_fashion_ai_user_date on public.pml_log_fashion_ai (id_user, ds_kind, dt_created desc);

-- dt_updated automático (función ya existente de MyBrain)
drop trigger if exists trg_fashion_brand_updated on public.pml_dim_fashion_brand;
create trigger trg_fashion_brand_updated before update on public.pml_dim_fashion_brand
  for each row execute function public.update_mybrain_updated_at();

-- RLS: cada usuario solo ve y toca lo suyo
alter table public.pml_dim_fashion_category enable row level security;
alter table public.pml_dim_fashion_brand enable row level security;
alter table public.pml_rel_fashion_brand_category enable row level security;
alter table public.pml_dim_fashion_store enable row level security;
alter table public.pml_dim_fashion_suggestion enable row level security;
alter table public.pml_log_fashion_ai enable row level security;

drop policy if exists "Users manage own fashion categories" on public.pml_dim_fashion_category;
create policy "Users manage own fashion categories" on public.pml_dim_fashion_category
  for all to authenticated using ((select auth.uid()) = id_user) with check ((select auth.uid()) = id_user);

drop policy if exists "Users manage own fashion brands" on public.pml_dim_fashion_brand;
create policy "Users manage own fashion brands" on public.pml_dim_fashion_brand
  for all to authenticated using ((select auth.uid()) = id_user) with check ((select auth.uid()) = id_user);

drop policy if exists "Users manage own fashion brand categories" on public.pml_rel_fashion_brand_category;
create policy "Users manage own fashion brand categories" on public.pml_rel_fashion_brand_category
  for all to authenticated using ((select auth.uid()) = id_user)
  with check (
    (select auth.uid()) = id_user
    and exists (select 1 from public.pml_dim_fashion_brand b where b.id_brand = pml_rel_fashion_brand_category.id_brand and b.id_user = (select auth.uid()))
    and exists (select 1 from public.pml_dim_fashion_category c where c.id_category = pml_rel_fashion_brand_category.id_category and c.id_user = (select auth.uid()))
  );

drop policy if exists "Users manage own fashion stores" on public.pml_dim_fashion_store;
create policy "Users manage own fashion stores" on public.pml_dim_fashion_store
  for all to authenticated using ((select auth.uid()) = id_user)
  with check (
    (select auth.uid()) = id_user
    and exists (select 1 from public.pml_dim_fashion_brand b where b.id_brand = pml_dim_fashion_store.id_brand and b.id_user = (select auth.uid()))
  );

drop policy if exists "Users manage own fashion suggestions" on public.pml_dim_fashion_suggestion;
create policy "Users manage own fashion suggestions" on public.pml_dim_fashion_suggestion
  for all to authenticated using ((select auth.uid()) = id_user) with check ((select auth.uid()) = id_user);

drop policy if exists "Users read own fashion ai log" on public.pml_log_fashion_ai;
create policy "Users read own fashion ai log" on public.pml_log_fashion_ai
  for select to authenticated using ((select auth.uid()) = id_user);
drop policy if exists "Users add own fashion ai log" on public.pml_log_fashion_ai;
create policy "Users add own fashion ai log" on public.pml_log_fashion_ai
  for insert to authenticated with check ((select auth.uid()) = id_user);
