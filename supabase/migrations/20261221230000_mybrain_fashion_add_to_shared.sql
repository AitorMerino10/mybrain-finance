-- MyBrain · Moda: quien ve la moda que comparte alguien de su familia puede añadirle marcas nuevas.
-- Solo añade: cambiar o borrar lo que ya hay sigue siendo cosa de su dueña o dueño (RLS sin cambios).

create or replace function public.add_shared_fashion_brand(
  p_owner uuid,
  p_name text,
  p_url text,
  p_note text,
  p_price_tiers text[],
  p_categories text[],
  p_city text,
  p_address text
) returns uuid
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_brand uuid;
begin
  if p_owner is null or not exists (select 1 from public.shared_section_owners('ropa') o where o = p_owner) then
    raise exception 'No puedes añadir marcas a esa lista' using errcode = '42501';
  end if;

  insert into public.pml_dim_fashion_brand (id_user, ds_name, ds_url, ds_note, ds_price_tiers)
  values (p_owner, trim(p_name), p_url, nullif(trim(p_note), ''), coalesce(p_price_tiers, '{}'))
  returning id_brand into v_brand;

  insert into public.pml_rel_fashion_brand_category (id_brand, id_category, id_user)
  select v_brand, c.id_category, p_owner
  from public.pml_dim_fashion_category c
  where c.id_user = p_owner and c.ds_name = any (p_categories);

  if nullif(trim(p_city), '') is not null then
    insert into public.pml_dim_fashion_store (id_user, id_brand, ds_city, ds_address)
    values (p_owner, v_brand, trim(p_city), nullif(trim(p_address), ''));
  end if;

  return v_brand;
end;
$$;

revoke all on function public.add_shared_fashion_brand(uuid, text, text, text, text[], text[], text, text) from public, anon;
grant execute on function public.add_shared_fashion_brand(uuid, text, text, text, text[], text[], text, text) to authenticated;
comment on function public.add_shared_fashion_brand(uuid, text, text, text, text[], text[], text, text) is 'Moda: añade una marca nueva a la lista de alguien de la familia que la comparte';
