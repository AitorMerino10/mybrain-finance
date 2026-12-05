-- Watches: las marcas pasan de "tramo de precio" a "precio mínimo" (en euros)
-- y todos los precios de modelos quedan en euros.

alter table public.pml_dim_watch_brand add column if not exists nu_min_price numeric(12, 2);

-- Precios de modelos a euros (cambio aproximado).
update public.pml_dim_watch_model
set nu_price = round(nu_price * case ds_currency when 'USD' then 0.86 when 'GBP' then 1.15 when 'CHF' then 1.07 when 'JPY' then 0.0057 else 1 end),
    ds_currency = 'EUR'
where ds_currency is distinct from 'EUR';

-- Precio mínimo inicial: el modelo más barato apuntado de la marca; si no hay, el suelo del tramo antiguo.
update public.pml_dim_watch_brand b
set nu_min_price = coalesce(
  (select min(m.nu_price) from public.pml_dim_watch_model m where m.id_brand = b.id_brand and m.nu_price is not null),
  case b.ds_price_tier when '500_1500' then 500 when '1500_5000' then 1500 when '5000_15000' then 5000 when 'gt15000' then 15000 end
)
where b.nu_min_price is null;
