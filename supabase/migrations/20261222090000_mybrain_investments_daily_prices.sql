-- MyBrain · Inversiones: precios diarios automáticos.
-- Solo añade dos campos opcionales a los instrumentos; no crea tablas ni toca datos existentes.
alter table public.pml_dim_inv_instrument
  add column if not exists ds_price_symbol text,
  add column if not exists nu_interest_pct numeric(6, 3) check (nu_interest_pct is null or (nu_interest_pct >= 0 and nu_interest_pct <= 100));

comment on column public.pml_dim_inv_instrument.ds_price_symbol is 'Código de Yahoo Finance con el que se busca el precio cada día. Vacío: se usa el ticker o se busca por ISIN';
comment on column public.pml_dim_inv_instrument.nu_interest_pct is 'Interés anual (%) de las cuentas remuneradas, para estimar el saldo cada día';
