-- MyBrain · Relojes: marcas, modelos, estilos/complicaciones, listas, recursos y fotos.
-- Todo es por usuario (RLS con auth.uid()). Solo añade tablas nuevas; no toca nada existente.

-- Marcas
create table if not exists public.pml_dim_watch_brand (
  id_brand uuid primary key default gen_random_uuid(),
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ds_name text not null check (length(trim(ds_name)) > 0),
  ds_country_code text check (ds_country_code ~ '^[A-Z]{2}$'),
  ds_type text check (ds_type in ('classic', 'microbrand')),
  ds_price_tier text check (ds_price_tier in ('lt500', '500_1500', '1500_5000', '5000_15000', 'gt15000')),
  ds_note text,
  ds_url text,
  ds_photo_path text,
  dt_created timestamptz not null default now(),
  dt_updated timestamptz not null default now()
);
create unique index if not exists ux_watch_brand_user_name on public.pml_dim_watch_brand (id_user, lower(ds_name));
comment on table public.pml_dim_watch_brand is 'Relojes: marcas guardadas por el usuario';

-- Modelos
create table if not exists public.pml_dim_watch_model (
  id_model uuid primary key default gen_random_uuid(),
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id_brand uuid not null references public.pml_dim_watch_brand(id_brand) on delete cascade,
  ds_name text not null check (length(trim(ds_name)) > 0),
  ds_reference text,
  nu_price numeric(12, 2) check (nu_price is null or nu_price >= 0),
  ds_currency text not null default 'EUR' check (ds_currency ~ '^[A-Z]{3}$'),
  ds_movement text check (ds_movement in ('automatic', 'manual', 'quartz', 'solar', 'mechaquartz')),
  nu_frequency_hz numeric(4, 1) check (nu_frequency_hz is null or nu_frequency_hz > 0),
  nu_year int check (nu_year is null or nu_year between 1700 and 2100),
  nu_diameter_mm numeric(4, 1) check (nu_diameter_mm is null or nu_diameter_mm > 0),
  ds_note text,
  ds_url text,
  ds_photo_path text,
  is_owned boolean not null default false,
  dt_created timestamptz not null default now(),
  dt_updated timestamptz not null default now()
);
create index if not exists ix_watch_model_brand on public.pml_dim_watch_model (id_brand);
create index if not exists ix_watch_model_user on public.pml_dim_watch_model (id_user);
comment on table public.pml_dim_watch_model is 'Relojes: modelos concretos, con marca';

-- Vocabulario de estilos y complicaciones
create table if not exists public.pml_dim_watch_tag (
  id_tag uuid primary key default gen_random_uuid(),
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ds_kind text not null check (ds_kind in ('style', 'complication')),
  ds_name text not null check (length(trim(ds_name)) > 0),
  dt_created timestamptz not null default now()
);
create unique index if not exists ux_watch_tag_user_kind_name on public.pml_dim_watch_tag (id_user, ds_kind, lower(ds_name));
comment on table public.pml_dim_watch_tag is 'Relojes: estilos y complicaciones, compartidos por marcas y modelos';

create table if not exists public.pml_rel_watch_brand_tag (
  id_brand uuid not null references public.pml_dim_watch_brand(id_brand) on delete cascade,
  id_tag uuid not null references public.pml_dim_watch_tag(id_tag) on delete cascade,
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (id_brand, id_tag)
);

create table if not exists public.pml_rel_watch_model_tag (
  id_model uuid not null references public.pml_dim_watch_model(id_model) on delete cascade,
  id_tag uuid not null references public.pml_dim_watch_tag(id_tag) on delete cascade,
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (id_model, id_tag)
);

-- Listas libres (con o sin ranking)
create table if not exists public.pml_dim_watch_list (
  id_list uuid primary key default gen_random_uuid(),
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ds_name text not null check (length(trim(ds_name)) > 0),
  is_ranked boolean not null default true,
  nu_order int not null default 0,
  dt_created timestamptz not null default now(),
  dt_updated timestamptz not null default now()
);
create unique index if not exists ux_watch_list_user_name on public.pml_dim_watch_list (id_user, lower(ds_name));

create table if not exists public.pml_rel_watch_list_item (
  id_item uuid primary key default gen_random_uuid(),
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id_list uuid not null references public.pml_dim_watch_list(id_list) on delete cascade,
  id_brand uuid references public.pml_dim_watch_brand(id_brand) on delete cascade,
  id_model uuid references public.pml_dim_watch_model(id_model) on delete cascade,
  nu_position int not null default 0,
  ds_note text,
  dt_created timestamptz not null default now(),
  check ((id_brand is null) <> (id_model is null))
);
create unique index if not exists ux_watch_list_item_brand on public.pml_rel_watch_list_item (id_list, id_brand) where id_brand is not null;
create unique index if not exists ux_watch_list_item_model on public.pml_rel_watch_list_item (id_list, id_model) where id_model is not null;

-- Recursos: libros, canales, tiendas…
create table if not exists public.pml_dim_watch_resource (
  id_resource uuid primary key default gen_random_uuid(),
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ds_name text not null check (length(trim(ds_name)) > 0),
  ds_kind text not null default 'other' check (ds_kind in ('book', 'channel', 'shop', 'community', 'other')),
  ds_note text,
  ds_url text,
  dt_created timestamptz not null default now(),
  dt_updated timestamptz not null default now()
);

-- dt_updated automático (función ya existente de MyBrain)
drop trigger if exists trg_watch_brand_updated on public.pml_dim_watch_brand;
create trigger trg_watch_brand_updated before update on public.pml_dim_watch_brand
  for each row execute function public.update_mybrain_updated_at();
drop trigger if exists trg_watch_model_updated on public.pml_dim_watch_model;
create trigger trg_watch_model_updated before update on public.pml_dim_watch_model
  for each row execute function public.update_mybrain_updated_at();
drop trigger if exists trg_watch_list_updated on public.pml_dim_watch_list;
create trigger trg_watch_list_updated before update on public.pml_dim_watch_list
  for each row execute function public.update_mybrain_updated_at();
drop trigger if exists trg_watch_resource_updated on public.pml_dim_watch_resource;
create trigger trg_watch_resource_updated before update on public.pml_dim_watch_resource
  for each row execute function public.update_mybrain_updated_at();

-- RLS: cada usuario solo ve y toca lo suyo
alter table public.pml_dim_watch_brand enable row level security;
alter table public.pml_dim_watch_model enable row level security;
alter table public.pml_dim_watch_tag enable row level security;
alter table public.pml_rel_watch_brand_tag enable row level security;
alter table public.pml_rel_watch_model_tag enable row level security;
alter table public.pml_dim_watch_list enable row level security;
alter table public.pml_rel_watch_list_item enable row level security;
alter table public.pml_dim_watch_resource enable row level security;

drop policy if exists "Users manage own watch brands" on public.pml_dim_watch_brand;
create policy "Users manage own watch brands" on public.pml_dim_watch_brand
  for all using (auth.uid() = id_user) with check (auth.uid() = id_user);

drop policy if exists "Users manage own watch models" on public.pml_dim_watch_model;
create policy "Users manage own watch models" on public.pml_dim_watch_model
  for all using (auth.uid() = id_user)
  with check (
    auth.uid() = id_user
    and exists (select 1 from public.pml_dim_watch_brand b where b.id_brand = pml_dim_watch_model.id_brand and b.id_user = auth.uid())
  );

drop policy if exists "Users manage own watch tags" on public.pml_dim_watch_tag;
create policy "Users manage own watch tags" on public.pml_dim_watch_tag
  for all using (auth.uid() = id_user) with check (auth.uid() = id_user);

drop policy if exists "Users manage own watch brand tags" on public.pml_rel_watch_brand_tag;
create policy "Users manage own watch brand tags" on public.pml_rel_watch_brand_tag
  for all using (auth.uid() = id_user)
  with check (
    auth.uid() = id_user
    and exists (select 1 from public.pml_dim_watch_brand b where b.id_brand = pml_rel_watch_brand_tag.id_brand and b.id_user = auth.uid())
    and exists (select 1 from public.pml_dim_watch_tag t where t.id_tag = pml_rel_watch_brand_tag.id_tag and t.id_user = auth.uid())
  );

drop policy if exists "Users manage own watch model tags" on public.pml_rel_watch_model_tag;
create policy "Users manage own watch model tags" on public.pml_rel_watch_model_tag
  for all using (auth.uid() = id_user)
  with check (
    auth.uid() = id_user
    and exists (select 1 from public.pml_dim_watch_model m where m.id_model = pml_rel_watch_model_tag.id_model and m.id_user = auth.uid())
    and exists (select 1 from public.pml_dim_watch_tag t where t.id_tag = pml_rel_watch_model_tag.id_tag and t.id_user = auth.uid())
  );

drop policy if exists "Users manage own watch lists" on public.pml_dim_watch_list;
create policy "Users manage own watch lists" on public.pml_dim_watch_list
  for all using (auth.uid() = id_user) with check (auth.uid() = id_user);

drop policy if exists "Users manage own watch list items" on public.pml_rel_watch_list_item;
create policy "Users manage own watch list items" on public.pml_rel_watch_list_item
  for all using (auth.uid() = id_user)
  with check (
    auth.uid() = id_user
    and exists (select 1 from public.pml_dim_watch_list l where l.id_list = pml_rel_watch_list_item.id_list and l.id_user = auth.uid())
    and (id_brand is null or exists (select 1 from public.pml_dim_watch_brand b where b.id_brand = pml_rel_watch_list_item.id_brand and b.id_user = auth.uid()))
    and (id_model is null or exists (select 1 from public.pml_dim_watch_model m where m.id_model = pml_rel_watch_list_item.id_model and m.id_user = auth.uid()))
  );

drop policy if exists "Users manage own watch resources" on public.pml_dim_watch_resource;
create policy "Users manage own watch resources" on public.pml_dim_watch_resource
  for all using (auth.uid() = id_user) with check (auth.uid() = id_user);

-- Fotos: bucket privado; cada usuario solo su carpeta (<id_user>/...)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('watch-photos', 'watch-photos', false, 8388608, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
on conflict (id) do nothing;

drop policy if exists "Watch photos: read own" on storage.objects;
create policy "Watch photos: read own" on storage.objects
  for select to authenticated
  using (bucket_id = 'watch-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Watch photos: upload own" on storage.objects;
create policy "Watch photos: upload own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'watch-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Watch photos: update own" on storage.objects;
create policy "Watch photos: update own" on storage.objects
  for update to authenticated
  using (bucket_id = 'watch-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Watch photos: delete own" on storage.objects;
create policy "Watch photos: delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'watch-photos' and (storage.foldername(name))[1] = auth.uid()::text);
