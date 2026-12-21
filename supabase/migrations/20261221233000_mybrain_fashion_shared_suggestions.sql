-- MyBrain · Moda: lo que encuentra Descubrir es de la persona cuya moda se mira, la busque quien la busque.
-- La familia con la que se comparte Moda puede verlo, añadir lo que encuentre y marcarlo (guardada o descartada). No puede borrarlo.

create policy "Family reads shared fashion suggestions" on public.pml_dim_fashion_suggestion
  for select to authenticated using (id_user in (select public.shared_section_owners('ropa')));
create policy "Family adds shared fashion suggestions" on public.pml_dim_fashion_suggestion
  for insert to authenticated with check (id_user in (select public.shared_section_owners('ropa')));
create policy "Family marks shared fashion suggestions" on public.pml_dim_fashion_suggestion
  for update to authenticated
  using (id_user in (select public.shared_section_owners('ropa')))
  with check (id_user in (select public.shared_section_owners('ropa')));
