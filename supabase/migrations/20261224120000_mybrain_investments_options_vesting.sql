-- MyBrain · Inversiones: opciones de empresas no cotizadas por paquetes, con calendario de desbloqueo,
-- precio en su divisa e impuestos de cada compra. Solo añade columnas; no cambia ni borra datos.

alter table public.gnp_fct_inv_private_event
  -- Divisa del precio y precio en esa divisa (nu_price_eur: su equivalente en euros ese día, si se sabe)
  add column if not exists ds_currency text not null default 'EUR',
  add column if not exists nu_price numeric(18, 6) check (nu_price is null or nu_price >= 0),
  -- option_grant: meses hasta tenerlas todas y meses del primer tramo (antes no se desbloquea nada)
  add column if not exists nu_vesting_months integer check (nu_vesting_months is null or nu_vesting_months > 0),
  add column if not exists nu_cliff_months integer check (nu_cliff_months is null or nu_cliff_months >= 0),
  -- option_exercise: de qué paquete salen y en qué compra se pagaron
  add column if not exists id_grant uuid references public.gnp_fct_inv_private_event(id_event) on delete restrict,
  add column if not exists id_operation uuid references public.gnp_fct_inv_operation(id_operation) on delete cascade;

create index if not exists ix_inv_private_event_grant on public.gnp_fct_inv_private_event (id_grant);
create index if not exists ix_inv_private_event_operation on public.gnp_fct_inv_private_event (id_operation);

alter table public.gnp_fct_inv_operation
  -- Ganancia en especie al comprar por debajo del valor fiscal, lo pagado por ella (vacío = aún no se sabe) y su explicación
  add column if not exists nu_benefit_in_kind_eur numeric(18, 2) check (nu_benefit_in_kind_eur is null or nu_benefit_in_kind_eur >= 0),
  add column if not exists nu_benefit_tax_eur numeric(18, 2) check (nu_benefit_tax_eur is null or nu_benefit_tax_eur >= 0),
  add column if not exists ds_tax_note text;
