-- M4 Layout (25/10/2026): só o Gustavo edita layouts dos projetos («só eu posso editar os layouts nos
-- projetos, arrume isso»). Até aqui qualquer logado gravava os próprios rascunhos (0072); agora gravar,
-- mudar e excluir são só do dono dos projetos — o mesmo e-mail de DONO_PROJETOS
-- (src/lib/projetos/convidado.ts). Ler continua para qualquer logado; anon segue sem acesso.
-- A tabela estava vazia ao aplicar (nenhum layout de outra pessoa a perder).
drop policy if exists proj_layouts_insert on public.proj_layouts;
drop policy if exists proj_layouts_update on public.proj_layouts;
drop policy if exists proj_layouts_delete on public.proj_layouts;

create policy proj_layouts_insert on public.proj_layouts
  for insert to authenticated
  with check (lower(auth.jwt() ->> 'email') = 'medeirosmoreiragustavo@gmail.com' and created_by = auth.uid());
create policy proj_layouts_update on public.proj_layouts
  for update to authenticated
  using (lower(auth.jwt() ->> 'email') = 'medeirosmoreiragustavo@gmail.com')
  with check (lower(auth.jwt() ->> 'email') = 'medeirosmoreiragustavo@gmail.com');
create policy proj_layouts_delete on public.proj_layouts
  for delete to authenticated
  using (lower(auth.jwt() ->> 'email') = 'medeirosmoreiragustavo@gmail.com');
