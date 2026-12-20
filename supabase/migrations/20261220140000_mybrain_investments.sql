-- MyBrain · Inversiones: instrumentos, operaciones (compras, ventas, traspasos, dividendos, comisiones…),
-- valoraciones semanales, tesis, reglas y lo que encuentran los agentes (señales e informes).
-- Todo es por usuario (RLS con auth.uid()). Solo añade tablas nuevas; no toca nada existente.

-- Instrumentos: acciones, fondos, ETFs, monetarios, cuentas remuneradas…
create table if not exists public.pml_dim_inv_instrument (
  id_instrument uuid primary key default gen_random_uuid(),
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ds_name text not null check (length(trim(ds_name)) > 0),
  ds_isin text check (ds_isin is null or ds_isin ~ '^[A-Z]{2}[A-Z0-9]{9}[0-9]$'),
  ds_ticker text,
  ds_kind text not null check (ds_kind in ('stock', 'fund', 'index_fund', 'etf', 'money_market', 'fixed_income', 'cash_account', 'unlisted')),
  ds_currency text not null default 'EUR' check (ds_currency ~ '^[A-Z]{3}$'),
  nu_ter_pct numeric(6, 3),
  nu_incentive_pct numeric(6, 3),
  ds_plan text,
  ds_note text,
  is_watchlist boolean not null default false,
  dt_created timestamptz not null default now(),
  dt_updated timestamptz not null default now()
);
create unique index if not exists ux_inv_instrument_user_isin on public.pml_dim_inv_instrument (id_user, ds_isin) where ds_isin is not null;
create unique index if not exists ux_inv_instrument_user_name on public.pml_dim_inv_instrument (id_user, lower(ds_name));
comment on table public.pml_dim_inv_instrument is 'Inversiones: cada valor, fondo o cuenta en la que invertimos o que vigilamos';

-- Operaciones: el histórico completo
create table if not exists public.gnp_fct_inv_operation (
  id_operation uuid primary key default gen_random_uuid(),
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id_instrument uuid not null references public.pml_dim_inv_instrument(id_instrument) on delete cascade,
  ds_broker text not null check (ds_broker in ('santander', 'trade_republic', 'other')),
  dt_operation date not null,
  is_date_approx boolean not null default false,
  ds_type text not null check (ds_type in (
    'buy', 'sell', 'subscription', 'redemption', 'transfer_in', 'transfer_out',
    'dividend', 'interest', 'fee', 'deposit', 'withdrawal'
  )),
  nu_quantity numeric(18, 6),
  nu_price numeric(18, 6),
  ds_price_currency text check (ds_price_currency is null or ds_price_currency ~ '^[A-Z]{3}$'),
  -- Importe principal en euros: lo pagado (compra), lo cobrado (venta), el bruto (dividendo/interés) o la comisión
  nu_amount_eur numeric(14, 2) not null check (nu_amount_eur >= 0),
  nu_fees_eur numeric(14, 2) not null default 0 check (nu_fees_eur >= 0),
  nu_fx_cost_eur numeric(14, 2) not null default 0 check (nu_fx_cost_eur >= 0),
  nu_tax_eur numeric(14, 2) not null default 0 check (nu_tax_eur >= 0),
  nu_net_eur numeric(14, 2),
  nu_realized_pnl_eur numeric(14, 2),
  ds_note text,
  ds_source text,
  dt_created timestamptz not null default now(),
  dt_updated timestamptz not null default now()
);
create index if not exists ix_inv_operation_user_date on public.gnp_fct_inv_operation (id_user, dt_operation desc);
create index if not exists ix_inv_operation_instrument on public.gnp_fct_inv_operation (id_instrument);
comment on table public.gnp_fct_inv_operation is 'Inversiones: compras, ventas, traspasos, dividendos, intereses, comisiones, ingresos y retiradas';

-- Valoraciones: foto del valor de cada posición en una fecha (semanal)
create table if not exists public.gnp_fct_inv_valuation (
  id_valuation uuid primary key default gen_random_uuid(),
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id_instrument uuid not null references public.pml_dim_inv_instrument(id_instrument) on delete cascade,
  ds_broker text not null check (ds_broker in ('santander', 'trade_republic', 'other')),
  dt_valuation date not null,
  nu_quantity numeric(18, 6),
  nu_price numeric(18, 6),
  ds_price_currency text,
  nu_value_eur numeric(14, 2) not null check (nu_value_eur >= 0),
  nu_invested_eur numeric(14, 2),
  ds_source text,
  dt_created timestamptz not null default now()
);
create unique index if not exists ux_inv_valuation on public.gnp_fct_inv_valuation (id_user, id_instrument, ds_broker, dt_valuation);
create index if not exists ix_inv_valuation_user_date on public.gnp_fct_inv_valuation (id_user, dt_valuation);
comment on table public.gnp_fct_inv_valuation is 'Inversiones: valor de cada posición en una fecha, para ver la evolución semana a semana';

-- Tesis de cada acción suelta: por qué la tenemos y cuándo la revisamos
create table if not exists public.pml_dim_inv_thesis (
  id_thesis uuid primary key default gen_random_uuid(),
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id_instrument uuid not null references public.pml_dim_inv_instrument(id_instrument) on delete cascade,
  ds_thesis text not null,
  ds_conditions text[] not null default '{}',
  nu_max_weight_pct numeric(5, 2),
  dt_review date,
  ds_status text not null default 'active' check (ds_status in ('active', 'review', 'broken', 'closed')),
  dt_created timestamptz not null default now(),
  dt_updated timestamptz not null default now()
);
create unique index if not exists ux_inv_thesis_instrument on public.pml_dim_inv_thesis (id_instrument);

-- Reglas de la cartera (las leen también los agentes)
create table if not exists public.pml_cfg_inv_rule (
  id_rule uuid primary key default gen_random_uuid(),
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nu_order int not null default 0,
  ds_rule text not null check (length(trim(ds_rule)) > 0),
  dt_created timestamptz not null default now()
);

-- Señales de los agentes: noticias, alertas e ideas
create table if not exists public.gnp_fct_inv_signal (
  id_signal uuid primary key default gen_random_uuid(),
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  dt_signal timestamptz not null default now(),
  ds_agent text not null check (ds_agent in ('portfolio', 'holdings', 'opportunities', 'market')),
  id_instrument uuid references public.pml_dim_inv_instrument(id_instrument) on delete set null,
  ds_subject text,
  ds_title text not null,
  ds_summary text not null,
  ds_impact text not null default 'neutral' check (ds_impact in ('positive', 'negative', 'neutral', 'mixed')),
  ds_action text not null default 'none' check (ds_action in ('buy', 'hold', 'sell', 'watch', 'none')),
  ds_confidence text not null default 'medium' check (ds_confidence in ('low', 'medium', 'high')),
  ds_horizon text,
  ds_urls text[] not null default '{}',
  is_read boolean not null default false,
  is_archived boolean not null default false
);
create index if not exists ix_inv_signal_user_date on public.gnp_fct_inv_signal (id_user, dt_signal desc);

-- Informes de los agentes (análisis semanal, resumen del mercado…)
create table if not exists public.gnp_fct_inv_report (
  id_report uuid primary key default gen_random_uuid(),
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  dt_report timestamptz not null default now(),
  ds_agent text not null check (ds_agent in ('portfolio', 'holdings', 'opportunities', 'market')),
  ds_title text not null,
  ds_body text not null,
  js_payload jsonb
);
create index if not exists ix_inv_report_user_date on public.gnp_fct_inv_report (id_user, dt_report desc);

-- dt_updated automático (función ya existente de MyBrain)
drop trigger if exists trg_inv_instrument_updated on public.pml_dim_inv_instrument;
create trigger trg_inv_instrument_updated before update on public.pml_dim_inv_instrument
  for each row execute function public.update_mybrain_updated_at();
drop trigger if exists trg_inv_operation_updated on public.gnp_fct_inv_operation;
create trigger trg_inv_operation_updated before update on public.gnp_fct_inv_operation
  for each row execute function public.update_mybrain_updated_at();
drop trigger if exists trg_inv_thesis_updated on public.pml_dim_inv_thesis;
create trigger trg_inv_thesis_updated before update on public.pml_dim_inv_thesis
  for each row execute function public.update_mybrain_updated_at();

-- RLS: cada usuario solo ve y toca lo suyo
alter table public.pml_dim_inv_instrument enable row level security;
alter table public.gnp_fct_inv_operation enable row level security;
alter table public.gnp_fct_inv_valuation enable row level security;
alter table public.pml_dim_inv_thesis enable row level security;
alter table public.pml_cfg_inv_rule enable row level security;
alter table public.gnp_fct_inv_signal enable row level security;
alter table public.gnp_fct_inv_report enable row level security;

drop policy if exists "Users manage own inv instruments" on public.pml_dim_inv_instrument;
create policy "Users manage own inv instruments" on public.pml_dim_inv_instrument
  for all using (auth.uid() = id_user) with check (auth.uid() = id_user);

drop policy if exists "Users manage own inv operations" on public.gnp_fct_inv_operation;
create policy "Users manage own inv operations" on public.gnp_fct_inv_operation
  for all using (auth.uid() = id_user)
  with check (
    auth.uid() = id_user
    and exists (select 1 from public.pml_dim_inv_instrument i where i.id_instrument = gnp_fct_inv_operation.id_instrument and i.id_user = auth.uid())
  );

drop policy if exists "Users manage own inv valuations" on public.gnp_fct_inv_valuation;
create policy "Users manage own inv valuations" on public.gnp_fct_inv_valuation
  for all using (auth.uid() = id_user)
  with check (
    auth.uid() = id_user
    and exists (select 1 from public.pml_dim_inv_instrument i where i.id_instrument = gnp_fct_inv_valuation.id_instrument and i.id_user = auth.uid())
  );

drop policy if exists "Users manage own inv theses" on public.pml_dim_inv_thesis;
create policy "Users manage own inv theses" on public.pml_dim_inv_thesis
  for all using (auth.uid() = id_user)
  with check (
    auth.uid() = id_user
    and exists (select 1 from public.pml_dim_inv_instrument i where i.id_instrument = pml_dim_inv_thesis.id_instrument and i.id_user = auth.uid())
  );

drop policy if exists "Users manage own inv rules" on public.pml_cfg_inv_rule;
create policy "Users manage own inv rules" on public.pml_cfg_inv_rule
  for all using (auth.uid() = id_user) with check (auth.uid() = id_user);

drop policy if exists "Users manage own inv signals" on public.gnp_fct_inv_signal;
create policy "Users manage own inv signals" on public.gnp_fct_inv_signal
  for all using (auth.uid() = id_user) with check (auth.uid() = id_user);

drop policy if exists "Users manage own inv reports" on public.gnp_fct_inv_report;
create policy "Users manage own inv reports" on public.gnp_fct_inv_report
  for all using (auth.uid() = id_user) with check (auth.uid() = id_user);
