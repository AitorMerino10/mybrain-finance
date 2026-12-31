-- MyBrain · Gastro: recetas, vinos y restaurantes, con entradas, fotos, bodega y relación con los gastos.
-- Solo añade tablas nuevas; no toca nada existente.
--
-- Común o individual: id_family con valor = lo ve y lo cambia toda esa familia; id_family vacío = solo su dueño.
-- Todo lo que cuelga de una ficha (entradas, fotos, compras, enlaces) hereda su permiso: las políticas comprueban
-- que la ficha sea visible para quien pregunta, y esa comprobación pasa a su vez por el RLS de la ficha.

-- 1. Cómo usa Gastro cada persona
create table public.pml_cfg_gastro (
  id_user uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  id_family uuid,
  is_cellar_enabled boolean not null default false,
  dt_created timestamptz not null default now(),
  dt_updated timestamptz not null default now()
);
comment on table public.pml_cfg_gastro is 'Gastro: común (id_family) o individual (vacío), y si se usa la bodega';

-- 2. Listas configurables
create table public.pml_dim_gastro_option (
  id_option uuid primary key default gen_random_uuid(),
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id_family uuid,
  ds_list text not null check (ds_list in ('status', 'recipe_type', 'cuisine', 'wine_type', 'country', 'tag')),
  ds_name text not null check (length(trim(ds_name)) between 1 and 40),
  nu_order int not null default 0,
  dt_created timestamptz not null default now()
);
create unique index ux_gastro_option_family on public.pml_dim_gastro_option (id_family, ds_list, lower(ds_name)) where id_family is not null;
create unique index ux_gastro_option_user on public.pml_dim_gastro_option (id_user, ds_list, lower(ds_name)) where id_family is null;

-- 3. Fichas. Las opciones se guardan por su nombre: así la ficha se entiende igual al pasar de común a individual.
create table public.pml_dim_gastro_item (
  id_item uuid primary key default gen_random_uuid(),
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id_family uuid,
  ds_kind text not null check (ds_kind in ('recipe', 'wine', 'restaurant')),
  ds_name text not null check (length(trim(ds_name)) between 1 and 120),
  -- 'want' (queremos probar), 'tried' (probado) o el nombre de un estado propio
  ds_status text not null default 'want',
  ds_type text,
  ds_country text,
  ds_tags text[] not null default '{}',
  ds_note text,
  ds_url text,
  ds_ingredients text,
  ds_steps text,
  ds_address text,
  ft_latitude double precision check (ft_latitude between -90 and 90),
  ft_longitude double precision check (ft_longitude between -180 and 180),
  ds_place_id text,
  nu_price numeric(12, 2) check (nu_price >= 0),
  dt_created timestamptz not null default now(),
  dt_updated timestamptz not null default now(),
  check ((ft_latitude is null) = (ft_longitude is null))
);
create index ix_gastro_item_user on public.pml_dim_gastro_item (id_user);
create index ix_gastro_item_family on public.pml_dim_gastro_item (id_family) where id_family is not null;
comment on table public.pml_dim_gastro_item is 'Gastro: fichas de recetas, vinos y restaurantes';

-- 4. Compras de botellas (bodega)
create table public.gnp_fct_gastro_purchase (
  id_purchase uuid primary key default gen_random_uuid(),
  id_item uuid not null references public.pml_dim_gastro_item(id_item) on delete cascade,
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  dt_date date not null,
  nu_bottles int not null check (nu_bottles between 1 and 999),
  nu_price numeric(12, 2) check (nu_price >= 0),
  dt_created timestamptz not null default now(),
  unique (id_purchase, id_item)
);
create index ix_gastro_purchase_item on public.gnp_fct_gastro_purchase (id_item);

-- 5. Entradas: cada vez que se cocina, se va o se bebe
create table public.gnp_fct_gastro_entry (
  id_entry uuid primary key default gen_random_uuid(),
  id_item uuid not null references public.pml_dim_gastro_item(id_item) on delete cascade,
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  dt_date date not null,
  -- Coste aproximado, para cuando no hay un gasto que sea entero de esta entrada
  nu_cost numeric(12, 2) check (nu_cost >= 0),
  -- Botella sacada de esta compra de la bodega
  id_purchase uuid references public.gnp_fct_gastro_purchase(id_purchase) on delete set null,
  dt_created timestamptz not null default now(),
  unique (id_entry, id_item)
);
create index ix_gastro_entry_item on public.gnp_fct_gastro_entry (id_item);
create index ix_gastro_entry_purchase on public.gnp_fct_gastro_entry (id_purchase);

-- 6. Nota y comentario de cada persona en cada entrada
create table public.gnp_fct_gastro_opinion (
  id_entry uuid not null,
  id_item uuid not null,
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nu_rating int check (nu_rating between 1 and 5),
  ds_comment text,
  dt_updated timestamptz not null default now(),
  primary key (id_entry, id_user),
  foreign key (id_entry, id_item) references public.gnp_fct_gastro_entry (id_entry, id_item) on delete cascade
);
create index ix_gastro_opinion_item on public.gnp_fct_gastro_opinion (id_item);

-- 7. Fotos, de la ficha o de una entrada
create table public.pml_dim_gastro_photo (
  id_photo uuid primary key default gen_random_uuid(),
  id_item uuid not null references public.pml_dim_gastro_item(id_item) on delete cascade,
  id_entry uuid,
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ds_path text not null,
  dt_created timestamptz not null default now(),
  foreign key (id_entry, id_item) references public.gnp_fct_gastro_entry (id_entry, id_item) on delete cascade
);
create index ix_gastro_photo_item on public.pml_dim_gastro_photo (id_item);
create index ix_gastro_photo_entry on public.pml_dim_gastro_photo (id_entry);

-- 8. Relación con Finance: un gasto con una entrada o con una compra de botellas
create table public.pml_rel_gastro_transaction (
  id_link uuid primary key default gen_random_uuid(),
  id_item uuid not null references public.pml_dim_gastro_item(id_item) on delete cascade,
  id_entry uuid,
  id_purchase uuid,
  id_transaction uuid not null references public.gnp_fct_transactions(id_transaction) on delete cascade,
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  -- true: el importe entero es de esta entrada. false: solo una parte (p. ej. el ticket del súper)
  is_full boolean not null default true,
  dt_created timestamptz not null default now(),
  check ((id_entry is null) <> (id_purchase is null)),
  unique (id_entry, id_transaction),
  unique (id_purchase, id_transaction),
  foreign key (id_entry, id_item) references public.gnp_fct_gastro_entry (id_entry, id_item) on delete cascade,
  foreign key (id_purchase, id_item) references public.gnp_fct_gastro_purchase (id_purchase, id_item) on delete cascade
);
create index ix_gastro_link_item on public.pml_rel_gastro_transaction (id_item);
create index ix_gastro_link_transaction on public.pml_rel_gastro_transaction (id_transaction);

-- dt_updated automático (función ya existente de MyBrain)
create trigger trg_gastro_cfg_updated before update on public.pml_cfg_gastro
  for each row execute function public.update_mybrain_updated_at();
create trigger trg_gastro_item_updated before update on public.pml_dim_gastro_item
  for each row execute function public.update_mybrain_updated_at();
create trigger trg_gastro_opinion_updated before update on public.gnp_fct_gastro_opinion
  for each row execute function public.update_mybrain_updated_at();

-- En un Gastro común cualquiera puede cambiar una ficha, pero no quedársela
create function public.gastro_keep_owner() returns trigger language plpgsql set search_path = '' as $$
begin
  new.id_user := old.id_user;
  return new;
end $$;
create trigger trg_gastro_item_owner before update on public.pml_dim_gastro_item for each row execute function public.gastro_keep_owner();
create trigger trg_gastro_option_owner before update on public.pml_dim_gastro_option for each row execute function public.gastro_keep_owner();
create trigger trg_gastro_entry_owner before update on public.gnp_fct_gastro_entry for each row execute function public.gastro_keep_owner();
create trigger trg_gastro_purchase_owner before update on public.gnp_fct_gastro_purchase for each row execute function public.gastro_keep_owner();

-- 9. RLS
alter table public.pml_cfg_gastro enable row level security;
alter table public.pml_dim_gastro_option enable row level security;
alter table public.pml_dim_gastro_item enable row level security;
alter table public.gnp_fct_gastro_purchase enable row level security;
alter table public.gnp_fct_gastro_entry enable row level security;
alter table public.gnp_fct_gastro_opinion enable row level security;
alter table public.pml_dim_gastro_photo enable row level security;
alter table public.pml_rel_gastro_transaction enable row level security;

create policy "Users manage own gastro settings" on public.pml_cfg_gastro
  for all to authenticated using (id_user = (select auth.uid()))
  with check (id_user = (select auth.uid()) and (id_family is null or public.is_family_member(id_family)));
-- Para poder decir "tu familia ya tiene un Gastro común"
create policy "Family sees common gastro" on public.pml_cfg_gastro
  for select to authenticated using (id_family is not null and public.is_family_member(id_family));

create policy "Gastro options: see and change" on public.pml_dim_gastro_option
  for all to authenticated
  using ((id_family is null and id_user = (select auth.uid())) or (id_family is not null and public.is_family_member(id_family)))
  with check ((id_family is null and id_user = (select auth.uid())) or (id_family is not null and public.is_family_member(id_family)));

-- Al dueño nunca se le esconde lo suyo, aunque salga de la familia
create policy "Gastro items: read" on public.pml_dim_gastro_item
  for select to authenticated using (id_user = (select auth.uid()) or (id_family is not null and public.is_family_member(id_family)));
create policy "Gastro items: add own" on public.pml_dim_gastro_item
  for insert to authenticated with check (id_user = (select auth.uid()) and (id_family is null or public.is_family_member(id_family)));
create policy "Gastro items: change" on public.pml_dim_gastro_item
  for update to authenticated
  using (id_user = (select auth.uid()) or (id_family is not null and public.is_family_member(id_family)))
  with check ((id_family is null and id_user = (select auth.uid())) or (id_family is not null and public.is_family_member(id_family)));
create policy "Gastro items: delete" on public.pml_dim_gastro_item
  for delete to authenticated using (id_user = (select auth.uid()) or (id_family is not null and public.is_family_member(id_family)));

create policy "Gastro purchases follow item" on public.gnp_fct_gastro_purchase
  for all to authenticated
  using (exists (select 1 from public.pml_dim_gastro_item i where i.id_item = gnp_fct_gastro_purchase.id_item))
  with check (exists (select 1 from public.pml_dim_gastro_item i where i.id_item = gnp_fct_gastro_purchase.id_item));

create policy "Gastro entries follow item" on public.gnp_fct_gastro_entry
  for all to authenticated
  using (exists (select 1 from public.pml_dim_gastro_item i where i.id_item = gnp_fct_gastro_entry.id_item))
  with check (
    exists (select 1 from public.pml_dim_gastro_item i where i.id_item = gnp_fct_gastro_entry.id_item)
    and (
      id_purchase is null
      or exists (select 1 from public.gnp_fct_gastro_purchase p where p.id_purchase = gnp_fct_gastro_entry.id_purchase and p.id_item = gnp_fct_gastro_entry.id_item)
    )
  );

-- La opinión de cada uno solo la cambia él
create policy "Gastro opinions: read with item" on public.gnp_fct_gastro_opinion
  for select to authenticated using (exists (select 1 from public.pml_dim_gastro_item i where i.id_item = gnp_fct_gastro_opinion.id_item));
create policy "Gastro opinions: write own" on public.gnp_fct_gastro_opinion
  for all to authenticated
  using (id_user = (select auth.uid()))
  with check (id_user = (select auth.uid()) and exists (select 1 from public.pml_dim_gastro_item i where i.id_item = gnp_fct_gastro_opinion.id_item));

create policy "Gastro photos follow item" on public.pml_dim_gastro_photo
  for all to authenticated
  using (exists (select 1 from public.pml_dim_gastro_item i where i.id_item = pml_dim_gastro_photo.id_item))
  with check (
    exists (select 1 from public.pml_dim_gastro_item i where i.id_item = pml_dim_gastro_photo.id_item)
    and split_part(ds_path, '/', 1) = id_item::text
  );

-- Solo se puede relacionar un gasto que esa persona ya puede ver en Finance
create policy "Gastro links follow item" on public.pml_rel_gastro_transaction
  for all to authenticated
  using (exists (select 1 from public.pml_dim_gastro_item i where i.id_item = pml_rel_gastro_transaction.id_item))
  with check (
    exists (select 1 from public.pml_dim_gastro_item i where i.id_item = pml_rel_gastro_transaction.id_item)
    and exists (select 1 from public.gnp_fct_transactions t where t.id_transaction = pml_rel_gastro_transaction.id_transaction)
  );

-- 10. Cambiar entre común e individual: ajustes, fichas propias y listas, todo o nada
create function public.gastro_set_space(p_family uuid, p_cellar boolean)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_previous uuid;
begin
  if v_user is null then raise exception 'Sin sesión'; end if;
  select id_family into v_previous from public.pml_cfg_gastro where id_user = v_user;

  insert into public.pml_cfg_gastro (id_user, id_family, is_cellar_enabled) values (v_user, p_family, p_cellar)
  on conflict (id_user) do update set id_family = excluded.id_family, is_cellar_enabled = excluded.is_cellar_enabled;

  update public.pml_dim_gastro_item set id_family = p_family
  where id_user = v_user and id_family is distinct from p_family;

  -- Las listas del otro espacio se copian si el nuevo aún no tiene ninguna
  if v_previous is distinct from p_family and not exists (
    select 1 from public.pml_dim_gastro_option o
    where case when p_family is null then o.id_family is null and o.id_user = v_user else o.id_family = p_family end
  ) then
    insert into public.pml_dim_gastro_option (id_user, id_family, ds_list, ds_name, nu_order)
    select v_user, p_family, o.ds_list, o.ds_name, o.nu_order from public.pml_dim_gastro_option o
    where case when v_previous is null then o.id_family is null and o.id_user = v_user else o.id_family = v_previous end;
  end if;
end $$;

-- Cambiar el nombre de una opción la cambia también en las fichas que la usan
create function public.gastro_rename_option(p_option uuid, p_name text)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  o public.pml_dim_gastro_option;
  v_name text := trim(p_name);
begin
  select * into o from public.pml_dim_gastro_option where id_option = p_option;
  if not found then raise exception 'Esa opción ya no existe'; end if;
  update public.pml_dim_gastro_option set ds_name = v_name where id_option = p_option;
  update public.pml_dim_gastro_item i set
    ds_status = case when o.ds_list = 'status' and i.ds_status = o.ds_name then v_name else i.ds_status end,
    ds_type = case when i.ds_type = o.ds_name and o.ds_list = case i.ds_kind when 'recipe' then 'recipe_type' when 'wine' then 'wine_type' else 'cuisine' end then v_name else i.ds_type end,
    ds_country = case when o.ds_list = 'country' and i.ds_country = o.ds_name then v_name else i.ds_country end,
    ds_tags = case when o.ds_list = 'tag' then array_replace(i.ds_tags, o.ds_name, v_name) else i.ds_tags end
  where (case when o.id_family is null then i.id_family is null and i.id_user = o.id_user else i.id_family = o.id_family end)
    and (o.ds_name in (i.ds_status, i.ds_type, i.ds_country) or o.ds_name = any (i.ds_tags));
end $$;

revoke execute on function public.gastro_set_space(uuid, boolean) from public, anon;
revoke execute on function public.gastro_rename_option(uuid, text) from public, anon;
grant execute on function public.gastro_set_space(uuid, boolean) to authenticated;
grant execute on function public.gastro_rename_option(uuid, text) to authenticated;

-- 11. Fotos: bucket privado, una carpeta por ficha (<id_item>/...), con el permiso de la ficha
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gastro-photos', 'gastro-photos', false, 8388608, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
on conflict (id) do nothing;

create policy "Gastro photos: read" on storage.objects for select to authenticated
  using (bucket_id = 'gastro-photos' and exists (select 1 from public.pml_dim_gastro_item i where i.id_item::text = split_part(objects.name, '/', 1)));
create policy "Gastro photos: upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'gastro-photos' and exists (select 1 from public.pml_dim_gastro_item i where i.id_item::text = split_part(objects.name, '/', 1)));
create policy "Gastro photos: delete" on storage.objects for delete to authenticated
  using (bucket_id = 'gastro-photos' and exists (select 1 from public.pml_dim_gastro_item i where i.id_item::text = split_part(objects.name, '/', 1)));
