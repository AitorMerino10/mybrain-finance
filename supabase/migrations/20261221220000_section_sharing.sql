-- MyBrain · Compartir secciones con la familia (Relojes, Inversiones y Ropa; Finance ya es familiar).
-- Cada persona decide, sección por sección, si los miembros de su familia pueden VER lo suyo.
-- Por defecto nadie comparte nada. Compartir nunca da permiso para crear, cambiar ni borrar:
-- las políticas "Users manage own…" no se tocan y siguen siendo las únicas que permiten escribir.

-- 1. El permiso: si existe la fila, esa persona comparte esa sección con esa familia.
--    Al salir de la familia, la fila se borra sola.
create table public.pml_cfg_section_share (
  id_family uuid not null,
  id_user uuid not null default auth.uid(),
  ds_section text not null check (ds_section in ('relojes', 'inversiones', 'ropa')),
  dt_created timestamptz not null default now(),
  primary key (id_family, id_user, ds_section),
  foreign key (id_family, id_user) references public.pml_rel_user_family (id_family, id_user) on delete cascade
);
comment on table public.pml_cfg_section_share is 'Secciones que cada usuario deja ver (solo lectura) a su familia';

alter table public.pml_cfg_section_share enable row level security;

create policy "Family members read section shares" on public.pml_cfg_section_share
  for select to authenticated using (id_user = (select auth.uid()) or public.is_family_member(id_family));
create policy "Users share own sections" on public.pml_cfg_section_share
  for insert to authenticated with check (id_user = (select auth.uid()) and public.is_family_member(id_family));
create policy "Users stop sharing own sections" on public.pml_cfg_section_share
  for delete to authenticated using (id_user = (select auth.uid()));

-- 2. De quién puedo ver una sección: gente de mi misma familia que la comparte con ella.
create function public.shared_section_owners(p_section text)
returns setof uuid language sql stable security definer set search_path = '' as $$
  select s.id_user
  from public.pml_cfg_section_share s
  join public.pml_rel_user_family me on me.id_family = s.id_family and me.id_user = auth.uid()
  where s.ds_section = p_section and s.id_user <> auth.uid()
$$;
revoke execute on function public.shared_section_owners(text) from public, anon;
grant execute on function public.shared_section_owners(text) to authenticated;

-- 3. Lectura de los datos compartidos. Fuera a propósito: recomendaciones y uso de IA de Ropa,
--    y la clave del widget de Inversiones, que son privadas.
create policy "Family reads shared watch brands" on public.pml_dim_watch_brand
  for select to authenticated using (id_user in (select public.shared_section_owners('relojes')));
create policy "Family reads shared watch models" on public.pml_dim_watch_model
  for select to authenticated using (id_user in (select public.shared_section_owners('relojes')));
create policy "Family reads shared watch tags" on public.pml_dim_watch_tag
  for select to authenticated using (id_user in (select public.shared_section_owners('relojes')));
create policy "Family reads shared watch brand tags" on public.pml_rel_watch_brand_tag
  for select to authenticated using (id_user in (select public.shared_section_owners('relojes')));
create policy "Family reads shared watch model tags" on public.pml_rel_watch_model_tag
  for select to authenticated using (id_user in (select public.shared_section_owners('relojes')));
create policy "Family reads shared watch lists" on public.pml_dim_watch_list
  for select to authenticated using (id_user in (select public.shared_section_owners('relojes')));
create policy "Family reads shared watch list items" on public.pml_rel_watch_list_item
  for select to authenticated using (id_user in (select public.shared_section_owners('relojes')));
create policy "Family reads shared watch resources" on public.pml_dim_watch_resource
  for select to authenticated using (id_user in (select public.shared_section_owners('relojes')));
create policy "Watch photos: family reads shared" on storage.objects
  for select to authenticated
  using (bucket_id = 'watch-photos' and (storage.foldername(name))[1] in (select o::text from public.shared_section_owners('relojes') o));

create policy "Family reads shared inv brokers" on public.pml_dim_inv_broker
  for select to authenticated using (id_user in (select public.shared_section_owners('inversiones')));
create policy "Family reads shared inv kinds" on public.pml_dim_inv_kind
  for select to authenticated using (id_user in (select public.shared_section_owners('inversiones')));
create policy "Family reads shared inv instruments" on public.pml_dim_inv_instrument
  for select to authenticated using (id_user in (select public.shared_section_owners('inversiones')));
create policy "Family reads shared inv theses" on public.pml_dim_inv_thesis
  for select to authenticated using (id_user in (select public.shared_section_owners('inversiones')));
create policy "Family reads shared inv rules" on public.pml_cfg_inv_rule
  for select to authenticated using (id_user in (select public.shared_section_owners('inversiones')));
create policy "Family reads shared inv operations" on public.gnp_fct_inv_operation
  for select to authenticated using (id_user in (select public.shared_section_owners('inversiones')));
create policy "Family reads shared inv valuations" on public.gnp_fct_inv_valuation
  for select to authenticated using (id_user in (select public.shared_section_owners('inversiones')));
create policy "Family reads shared inv private events" on public.gnp_fct_inv_private_event
  for select to authenticated using (id_user in (select public.shared_section_owners('inversiones')));
create policy "Family reads shared inv signals" on public.gnp_fct_inv_signal
  for select to authenticated using (id_user in (select public.shared_section_owners('inversiones')));
create policy "Family reads shared inv reports" on public.gnp_fct_inv_report
  for select to authenticated using (id_user in (select public.shared_section_owners('inversiones')));
create policy "Family reads shared inv topics" on public.gnp_fct_inv_topic
  for select to authenticated using (id_user in (select public.shared_section_owners('inversiones')));

create policy "Family reads shared fashion brands" on public.pml_dim_fashion_brand
  for select to authenticated using (id_user in (select public.shared_section_owners('ropa')));
create policy "Family reads shared fashion categories" on public.pml_dim_fashion_category
  for select to authenticated using (id_user in (select public.shared_section_owners('ropa')));
create policy "Family reads shared fashion brand categories" on public.pml_rel_fashion_brand_category
  for select to authenticated using (id_user in (select public.shared_section_owners('ropa')));
create policy "Family reads shared fashion stores" on public.pml_dim_fashion_store
  for select to authenticated using (id_user in (select public.shared_section_owners('ropa')));
