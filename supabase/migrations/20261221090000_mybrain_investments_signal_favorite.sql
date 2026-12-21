-- Señales favoritas: la estrella de la sección de lectura guarda la señal para volver a ella.
alter table public.gnp_fct_inv_signal add column if not exists is_favorite boolean not null default false;
create index if not exists ix_inv_signal_user_favorite on public.gnp_fct_inv_signal (id_user, dt_signal desc) where is_favorite;
