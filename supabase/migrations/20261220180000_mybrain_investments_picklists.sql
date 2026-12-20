-- MyBrain · Inversiones: brókers y tipos de inversión configurables por usuario.
-- Sustituye las listas fijas (ds_broker y ds_kind con CHECK) por tablas propias de cada usuario.
-- Los datos existentes se migran: cada valor fijo pasa a una fila de la tabla nueva.

-- 1. Brókers
create table if not exists public.pml_dim_inv_broker (
  id_broker uuid primary key default gen_random_uuid(),
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ds_name text not null check (length(trim(ds_name)) > 0),
  ds_color text not null default '#5E636E' check (ds_color ~ '^#[0-9A-Fa-f]{6}$'),
  nu_order int not null default 0,
  dt_created timestamptz not null default now(),
  dt_updated timestamptz not null default now()
);
create unique index if not exists ux_inv_broker_user_name on public.pml_dim_inv_broker (id_user, lower(ds_name));
comment on table public.pml_dim_inv_broker is 'Inversiones: brókers o bancos de cada usuario (lista editable)';

-- 2. Tipos de inversión. ds_base dice cómo se comporta (acción, fondo, cuenta remunerada, no cotizada…)
create table if not exists public.pml_dim_inv_kind (
  id_kind uuid primary key default gen_random_uuid(),
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ds_name text not null check (length(trim(ds_name)) > 0),
  ds_base text not null check (ds_base in ('stock', 'fund', 'index_fund', 'etf', 'money_market', 'fixed_income', 'cash_account', 'unlisted')),
  ds_color text not null default '#5E636E' check (ds_color ~ '^#[0-9A-Fa-f]{6}$'),
  nu_order int not null default 0,
  dt_created timestamptz not null default now(),
  dt_updated timestamptz not null default now()
);
create unique index if not exists ux_inv_kind_user_name on public.pml_dim_inv_kind (id_user, lower(ds_name));
comment on table public.pml_dim_inv_kind is 'Inversiones: tipos de inversión de cada usuario (lista editable)';

drop trigger if exists trg_inv_broker_updated on public.pml_dim_inv_broker;
create trigger trg_inv_broker_updated before update on public.pml_dim_inv_broker
  for each row execute function public.update_mybrain_updated_at();
drop trigger if exists trg_inv_kind_updated on public.pml_dim_inv_kind;
create trigger trg_inv_kind_updated before update on public.pml_dim_inv_kind
  for each row execute function public.update_mybrain_updated_at();

alter table public.pml_dim_inv_broker enable row level security;
alter table public.pml_dim_inv_kind enable row level security;
drop policy if exists "Users manage own inv brokers" on public.pml_dim_inv_broker;
create policy "Users manage own inv brokers" on public.pml_dim_inv_broker
  for all using (auth.uid() = id_user) with check (auth.uid() = id_user);
drop policy if exists "Users manage own inv kinds" on public.pml_dim_inv_kind;
create policy "Users manage own inv kinds" on public.pml_dim_inv_kind
  for all using (auth.uid() = id_user) with check (auth.uid() = id_user);

-- 3. Listas por defecto para quien ya tiene datos
insert into public.pml_dim_inv_kind (id_user, ds_name, ds_base, ds_color, nu_order)
select u.id_user, k.name, k.base, k.color, k.ord
from (select distinct id_user from public.pml_dim_inv_instrument) u
cross join (values
  ('Acciones', 'stock', '#0E1A2E', 1),
  ('Fondos de gestión activa', 'fund', '#4C8DF6', 2),
  ('Fondos indexados', 'index_fund', '#6FA8FF', 3),
  ('ETF', 'etf', '#2BB3A3', 4),
  ('Monetarios', 'money_market', '#E3A33B', 5),
  ('Renta fija', 'fixed_income', '#C98A2E', 6),
  ('Cuenta remunerada', 'cash_account', '#8B6FD6', 7),
  ('Empresas no cotizadas', 'unlisted', '#A6AAB2', 8)
) as k(name, base, color, ord)
on conflict do nothing;

insert into public.pml_dim_inv_broker (id_user, ds_name, ds_color, nu_order)
select distinct x.id_user,
  case x.ds_broker when 'santander' then 'Santander' when 'trade_republic' then 'Trade Republic' else 'Otro' end,
  case x.ds_broker when 'santander' then '#5E636E' when 'trade_republic' then '#0E1A2E' else '#A6AAB2' end,
  case x.ds_broker when 'santander' then 1 when 'trade_republic' then 2 else 3 end
from (
  select id_user, ds_broker from public.gnp_fct_inv_operation
  union select id_user, ds_broker from public.gnp_fct_inv_valuation
) x
on conflict do nothing;

-- 4. Operaciones y valoraciones apuntan al bróker
alter table public.gnp_fct_inv_operation add column if not exists id_broker uuid references public.pml_dim_inv_broker(id_broker) on delete restrict;
alter table public.gnp_fct_inv_valuation add column if not exists id_broker uuid references public.pml_dim_inv_broker(id_broker) on delete restrict;

update public.gnp_fct_inv_operation o set id_broker = b.id_broker
from public.pml_dim_inv_broker b
where b.id_user = o.id_user and o.id_broker is null
  and lower(b.ds_name) = case o.ds_broker when 'santander' then 'santander' when 'trade_republic' then 'trade republic' else 'otro' end;
update public.gnp_fct_inv_valuation v set id_broker = b.id_broker
from public.pml_dim_inv_broker b
where b.id_user = v.id_user and v.id_broker is null
  and lower(b.ds_name) = case v.ds_broker when 'santander' then 'santander' when 'trade_republic' then 'trade republic' else 'otro' end;

alter table public.gnp_fct_inv_operation alter column id_broker set not null;
alter table public.gnp_fct_inv_valuation alter column id_broker set not null;

drop index if exists public.ux_inv_valuation;
create unique index if not exists ux_inv_valuation on public.gnp_fct_inv_valuation (id_user, id_instrument, id_broker, dt_valuation);
create index if not exists ix_inv_operation_broker on public.gnp_fct_inv_operation (id_broker);

alter table public.gnp_fct_inv_operation drop column if exists ds_broker;
alter table public.gnp_fct_inv_valuation drop column if exists ds_broker;

-- 5. Instrumentos apuntan a su tipo
alter table public.pml_dim_inv_instrument add column if not exists id_kind uuid references public.pml_dim_inv_kind(id_kind) on delete restrict;
update public.pml_dim_inv_instrument i set id_kind = k.id_kind
from public.pml_dim_inv_kind k
where k.id_user = i.id_user and k.ds_base = i.ds_kind and i.id_kind is null;
alter table public.pml_dim_inv_instrument alter column id_kind set not null;
create index if not exists ix_inv_instrument_kind on public.pml_dim_inv_instrument (id_kind);
alter table public.pml_dim_inv_instrument drop column if exists ds_kind;

-- 6. RLS: lo que se referencia también tiene que ser del usuario
drop policy if exists "Users manage own inv instruments" on public.pml_dim_inv_instrument;
create policy "Users manage own inv instruments" on public.pml_dim_inv_instrument
  for all using (auth.uid() = id_user)
  with check (
    auth.uid() = id_user
    and exists (select 1 from public.pml_dim_inv_kind k where k.id_kind = pml_dim_inv_instrument.id_kind and k.id_user = auth.uid())
  );

drop policy if exists "Users manage own inv operations" on public.gnp_fct_inv_operation;
create policy "Users manage own inv operations" on public.gnp_fct_inv_operation
  for all using (auth.uid() = id_user)
  with check (
    auth.uid() = id_user
    and exists (select 1 from public.pml_dim_inv_instrument i where i.id_instrument = gnp_fct_inv_operation.id_instrument and i.id_user = auth.uid())
    and exists (select 1 from public.pml_dim_inv_broker b where b.id_broker = gnp_fct_inv_operation.id_broker and b.id_user = auth.uid())
  );

drop policy if exists "Users manage own inv valuations" on public.gnp_fct_inv_valuation;
create policy "Users manage own inv valuations" on public.gnp_fct_inv_valuation
  for all using (auth.uid() = id_user)
  with check (
    auth.uid() = id_user
    and exists (select 1 from public.pml_dim_inv_instrument i where i.id_instrument = gnp_fct_inv_valuation.id_instrument and i.id_user = auth.uid())
    and exists (select 1 from public.pml_dim_inv_broker b where b.id_broker = gnp_fct_inv_valuation.id_broker and b.id_user = auth.uid())
  );

-- 7. Listas por defecto para un usuario nuevo (la app la llama si no tiene ninguna)
create or replace function public.inv_seed_defaults()
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  if auth.uid() is null then
    return;
  end if;
  if not exists (select 1 from public.pml_dim_inv_kind where id_user = auth.uid()) then
    insert into public.pml_dim_inv_kind (id_user, ds_name, ds_base, ds_color, nu_order) values
      (auth.uid(), 'Acciones', 'stock', '#0E1A2E', 1),
      (auth.uid(), 'Fondos de gestión activa', 'fund', '#4C8DF6', 2),
      (auth.uid(), 'Fondos indexados', 'index_fund', '#6FA8FF', 3),
      (auth.uid(), 'ETF', 'etf', '#2BB3A3', 4),
      (auth.uid(), 'Monetarios', 'money_market', '#E3A33B', 5),
      (auth.uid(), 'Renta fija', 'fixed_income', '#C98A2E', 6),
      (auth.uid(), 'Cuenta remunerada', 'cash_account', '#8B6FD6', 7),
      (auth.uid(), 'Empresas no cotizadas', 'unlisted', '#A6AAB2', 8);
  end if;
  if not exists (select 1 from public.pml_dim_inv_broker where id_user = auth.uid()) then
    insert into public.pml_dim_inv_broker (id_user, ds_name, ds_color, nu_order) values (auth.uid(), 'Mi banco', '#0E1A2E', 1);
  end if;
end;
$$;
revoke all on function public.inv_seed_defaults() from public, anon;
grant execute on function public.inv_seed_defaults() to authenticated;
