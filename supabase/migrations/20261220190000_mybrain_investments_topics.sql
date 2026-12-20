-- Temas que sigo: señales o ideas que Aitor quiere que los agentes sigan investigando.
create table if not exists public.gnp_fct_inv_topic (
  id_topic uuid primary key default gen_random_uuid(),
  id_user uuid not null default auth.uid() references auth.users(id) on delete cascade,
  dt_created timestamptz not null default now(),
  dt_updated timestamptz not null default now(),
  ds_title text not null,
  ds_note text,
  id_instrument uuid references public.pml_dim_inv_instrument(id_instrument) on delete set null,
  id_signal_origin uuid references public.gnp_fct_inv_signal(id_signal) on delete set null,
  ds_status text not null default 'following' check (ds_status in ('following', 'closed')),
  ds_last_update text,
  dt_last_checked timestamptz
);
create index if not exists ix_inv_topic_user on public.gnp_fct_inv_topic (id_user, ds_status, dt_created desc);

alter table public.gnp_fct_inv_signal add column if not exists id_topic uuid references public.gnp_fct_inv_topic(id_topic) on delete set null;
create index if not exists ix_inv_signal_topic on public.gnp_fct_inv_signal (id_topic);

drop trigger if exists trg_inv_topic_updated on public.gnp_fct_inv_topic;
create trigger trg_inv_topic_updated before update on public.gnp_fct_inv_topic
  for each row execute function public.update_mybrain_updated_at();

alter table public.gnp_fct_inv_topic enable row level security;
drop policy if exists "Users manage own inv topics" on public.gnp_fct_inv_topic;
create policy "Users manage own inv topics" on public.gnp_fct_inv_topic
  for all using (auth.uid() = id_user)
  with check (
    auth.uid() = id_user
    and (id_instrument is null or exists (select 1 from public.pml_dim_inv_instrument i where i.id_instrument = gnp_fct_inv_topic.id_instrument and i.id_user = auth.uid()))
    and (id_signal_origin is null or exists (select 1 from public.gnp_fct_inv_signal s where s.id_signal = gnp_fct_inv_topic.id_signal_origin and s.id_user = auth.uid()))
  );

-- Una señal solo puede colgar de un tema del mismo usuario
drop policy if exists "Users manage own inv signals" on public.gnp_fct_inv_signal;
create policy "Users manage own inv signals" on public.gnp_fct_inv_signal
  for all using (auth.uid() = id_user)
  with check (
    auth.uid() = id_user
    and (id_topic is null or exists (select 1 from public.gnp_fct_inv_topic t where t.id_topic = gnp_fct_inv_signal.id_topic and t.id_user = auth.uid()))
  );
