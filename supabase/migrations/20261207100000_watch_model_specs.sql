-- Watches: ficha técnica de los modelos y de dónde sale el precio.
alter table public.pml_dim_watch_model
  add column if not exists ds_caliber text,
  add column if not exists nu_power_reserve_h numeric(5,1),
  add column if not exists nu_thickness_mm numeric(5,2),
  add column if not exists nu_lug_width_mm numeric(4,1),
  add column if not exists nu_water_resistance_m integer,
  add column if not exists ds_case_material text,
  add column if not exists ds_crystal text,
  add column if not exists ds_price_source text,
  add column if not exists dt_price_checked date;
