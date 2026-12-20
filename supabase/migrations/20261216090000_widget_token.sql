-- Widget del iPhone (Scriptable): clave personal de SOLO LECTURA para consultar cómo va el mes.
-- Es distinta de la clave del atajo de pagos (pml_cfg_api_token), que puede crear gastos pendientes:
-- así, si alguien ve la clave del widget, como mucho puede leer el resumen del mes, nunca escribir.
-- En la base de datos solo se guarda el hash (sha256) de la clave.

create table if not exists pml_cfg_widget_token (
  id_user uuid primary key references pml_dim_user(id_user) on delete cascade,
  id_family uuid not null references pml_dim_family(id_family) on delete cascade,
  ds_token_hash text not null unique,
  dt_created timestamptz not null default now(),
  dt_last_used timestamptz
);

alter table pml_cfg_widget_token enable row level security;

drop policy if exists "Users manage own widget token" on pml_cfg_widget_token;
create policy "Users manage own widget token"
  on pml_cfg_widget_token
  for all
  using (id_user = auth.uid())
  with check (id_user = auth.uid());
