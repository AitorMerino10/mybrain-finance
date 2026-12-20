-- MyBrain · Inversiones: empresas no cotizadas (Fever).
-- Opciones sobre acciones que nos dan y valoraciones de la empresa (una por ronda o por año).
-- Las compras y ventas de acciones siguen en gnp_fct_inv_operation. Solo añade una tabla nueva.

create table if not exists public.gnp_fct_inv_private_event (
  id_event uuid primary key default gen_random_uuid(),
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id_instrument uuid not null references public.pml_dim_inv_instrument(id_instrument) on delete cascade,
  dt_event date not null,
  -- option_grant: nos dan opciones (nu_shares = nº de opciones, nu_price_eur = precio de ejercicio)
  -- option_exercise: ejercemos opciones (nu_shares = nº de opciones ejercidas)
  -- valuation: nueva valoración (nu_price_eur = precio por acción, nu_company_valuation_eur = valoración de la empresa)
  ds_type text not null check (ds_type in ('option_grant', 'option_exercise', 'valuation')),
  nu_shares numeric(18, 4) check (nu_shares is null or nu_shares >= 0),
  nu_price_eur numeric(18, 6) check (nu_price_eur is null or nu_price_eur >= 0),
  nu_company_valuation_eur numeric(18, 2) check (nu_company_valuation_eur is null or nu_company_valuation_eur >= 0),
  ds_round text,
  dt_vesting date,
  ds_note text,
  dt_created timestamptz not null default now(),
  dt_updated timestamptz not null default now()
);
create index if not exists ix_inv_private_event_user on public.gnp_fct_inv_private_event (id_user, id_instrument, dt_event);
comment on table public.gnp_fct_inv_private_event is 'Inversiones: opciones y valoraciones de empresas no cotizadas';

drop trigger if exists trg_inv_private_event_updated on public.gnp_fct_inv_private_event;
create trigger trg_inv_private_event_updated before update on public.gnp_fct_inv_private_event
  for each row execute function public.update_mybrain_updated_at();

alter table public.gnp_fct_inv_private_event enable row level security;

drop policy if exists "Users manage own inv private events" on public.gnp_fct_inv_private_event;
create policy "Users manage own inv private events" on public.gnp_fct_inv_private_event
  for all using (auth.uid() = id_user)
  with check (
    auth.uid() = id_user
    and exists (select 1 from public.pml_dim_inv_instrument i where i.id_instrument = gnp_fct_inv_private_event.id_instrument and i.id_user = auth.uid())
  );
