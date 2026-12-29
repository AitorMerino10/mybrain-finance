-- Seguridad: RLS por familia en las tablas que no lo tenían.
-- Las rutas de servidor con service role no se ven afectadas (saltan RLS).

-- 1. Funciones auxiliares (security definer para evitar recursión en pml_rel_user_family)
create or replace function public.is_app_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(auth.uid() = 'bd65acd3-9c4c-4e84-a7e4-93e376773a49'::uuid, false)
$$;

create or replace function public.is_family_member(p_family uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.pml_rel_user_family
    where id_family = p_family and id_user = auth.uid()
  )
$$;

create or replace function public.can_access_transaction(p_transaction uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.gnp_fct_transactions t
    join public.pml_rel_user_family f on f.id_family = t.id_family
    where t.id_transaction = p_transaction and f.id_user = auth.uid()
  )
$$;

-- Un usuario es visible si comparte familia conmigo o aparece en movimientos de mis familias
create or replace function public.can_see_user(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_user = auth.uid()
    or exists (
      select 1
      from public.pml_rel_user_family mine
      join public.pml_rel_user_family other on other.id_family = mine.id_family
      where mine.id_user = auth.uid() and other.id_user = p_user
    )
    or exists (
      select 1
      from public.pml_rel_transaction_user tu
      join public.gnp_fct_transactions t on t.id_transaction = tu.id_transaction
      join public.pml_rel_user_family f on f.id_family = t.id_family
      where tu.id_user = p_user and f.id_user = auth.uid()
    )
$$;

revoke execute on function public.is_app_admin() from public, anon;
revoke execute on function public.is_family_member(uuid) from public, anon;
revoke execute on function public.can_access_transaction(uuid) from public, anon;
revoke execute on function public.can_see_user(uuid) from public, anon;
grant execute on function public.is_app_admin() to authenticated;
grant execute on function public.is_family_member(uuid) to authenticated;
grant execute on function public.can_access_transaction(uuid) to authenticated;
grant execute on function public.can_see_user(uuid) to authenticated;

-- 2. Activar RLS
alter table public.pml_rel_user_family enable row level security;
alter table public.pml_dim_user enable row level security;
alter table public.pml_dim_family enable row level security;
alter table public.pml_dim_family_request enable row level security;
alter table public.pml_dim_category enable row level security;
alter table public.pml_dim_subcategory enable row level security;
alter table public.pml_dim_tag enable row level security;
alter table public.pml_dim_transaction_type enable row level security;
alter table public.gnp_fct_transactions enable row level security;
alter table public.pml_rel_transaction_user enable row level security;
alter table public.pml_rel_transaction_tag enable row level security;
alter table public.pml_log_transaction_changes enable row level security;

-- 3. Políticas
-- Pertenencia a familias: solo lectura desde el cliente; las altas/bajas van por rutas de servidor
create policy "Read own family memberships" on public.pml_rel_user_family
  for select to authenticated
  using (id_user = auth.uid() or public.is_family_member(id_family) or public.is_app_admin());

-- Usuarios
create policy "Read visible users" on public.pml_dim_user
  for select to authenticated
  using (public.can_see_user(id_user) or public.is_app_admin());
create policy "Insert own user" on public.pml_dim_user
  for insert to authenticated with check (id_user = auth.uid());
create policy "Update own user" on public.pml_dim_user
  for update to authenticated using (id_user = auth.uid()) with check (id_user = auth.uid());

-- Familias
create policy "Read own families" on public.pml_dim_family
  for select to authenticated
  using (public.is_family_member(id_family) or public.is_app_admin());

-- Peticiones de familia
create policy "Read own or family requests" on public.pml_dim_family_request
  for select to authenticated
  using (id_user = auth.uid() or (id_family is not null and public.is_family_member(id_family)) or public.is_app_admin());
create policy "Create own requests" on public.pml_dim_family_request
  for insert to authenticated
  with check (id_user = auth.uid() and ds_status = 'pending' and id_approved_by is null);

-- Categorías, subcategorías y etiquetas por familia
create policy "Family members manage categories" on public.pml_dim_category
  for all to authenticated
  using (public.is_family_member(id_family)) with check (public.is_family_member(id_family));
create policy "Family members manage subcategories" on public.pml_dim_subcategory
  for all to authenticated
  using (exists (select 1 from public.pml_dim_category c where c.id_category = pml_dim_subcategory.id_category and public.is_family_member(c.id_family)))
  with check (exists (select 1 from public.pml_dim_category c where c.id_category = pml_dim_subcategory.id_category and public.is_family_member(c.id_family)));
create policy "Family members manage tags" on public.pml_dim_tag
  for all to authenticated
  using (public.is_family_member(id_family)) with check (public.is_family_member(id_family));

-- Tipos de movimiento: catálogo de solo lectura
create policy "Authenticated read transaction types" on public.pml_dim_transaction_type
  for select to authenticated using (true);

-- Movimientos y relaciones
create policy "Family members manage transactions" on public.gnp_fct_transactions
  for all to authenticated
  using (public.is_family_member(id_family)) with check (public.is_family_member(id_family));
create policy "Family members manage transaction users" on public.pml_rel_transaction_user
  for all to authenticated
  using (public.can_access_transaction(id_transaction)) with check (public.can_access_transaction(id_transaction));
create policy "Family members manage transaction tags" on public.pml_rel_transaction_tag
  for all to authenticated
  using (public.can_access_transaction(id_transaction)) with check (public.can_access_transaction(id_transaction));

-- Auditoría: solo lectura; la escribe el trigger
create policy "Family members read transaction log" on public.pml_log_transaction_changes
  for select to authenticated using (public.can_access_transaction(id_transaction));
alter function public.fn_log_transaction_changes() security definer;

-- 4. Política demasiado amplia en partidas
drop policy if exists "Authenticated users read budget types" on public.pml_dim_budget_type;

-- 5. search_path fijo en funciones de trigger
alter function public.update_family_request_updated() set search_path = public;
alter function public.update_mybrain_updated_at() set search_path = public;
alter function public.update_budget_funds_updated_at() set search_path = public;
alter function public.update_updated_at_column() set search_path = public;
alter function public.fn_log_transaction_changes() set search_path = public;
