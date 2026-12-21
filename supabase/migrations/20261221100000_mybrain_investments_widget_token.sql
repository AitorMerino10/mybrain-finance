-- Widget de inversiones del iPhone (Scriptable): clave propia de SOLO LECTURA, independiente de la del widget de gastos
-- (pml_cfg_widget_token). Así, crear o borrar una no afecta a la otra. Las inversiones son por usuario, no por familia.
-- En la base de datos solo se guarda el hash (sha256) de la clave.

create table if not exists public.pml_cfg_inv_widget_token (
  id_user uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  ds_token_hash text not null unique,
  dt_created timestamptz not null default now(),
  dt_last_used timestamptz
);

alter table public.pml_cfg_inv_widget_token enable row level security;

drop policy if exists "Users manage own investments widget token" on public.pml_cfg_inv_widget_token;
create policy "Users manage own investments widget token"
  on public.pml_cfg_inv_widget_token
  for all
  using (id_user = auth.uid())
  with check (id_user = auth.uid());
