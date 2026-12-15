-- 0191 · Manual da marca no lugar do «padrão» de royalties/fundo.
-- Gustavo (09/12/2026), sobre Royalties/Fundo «(padrão)» na marca: «isso é individual por unidade.
-- onde está o manual da marca?». Royalties e fundo ficam SÓ no contrato de cada unidade (aba Franquia);
-- as colunas royalties_*/fundo_*/padrao_a_conferir de m4_marcas ficam no banco (nada se apaga), sem tela.
-- Manual: resumo estruturado (manual jsonb) + o PDF num balde PRIVADO (o manual é da franqueadora).
-- Dados da Gaviões: manual de identidade v2 (Canva, 43 p., recebido 12/11/2026).

alter table public.m4_marcas add column if not exists manual jsonb;
alter table public.m4_marcas add column if not exists manual_arquivo text;

update public.m4_marcas set manual = jsonb_build_object(
  'versao', 'v2 · novembro de 2026 (43 páginas)',
  'cores', jsonb_build_array(
    jsonb_build_object('nome', 'Vermelho', 'hex', '#FF0000', 'grupo', 'primária'),
    jsonb_build_object('nome', 'Preto', 'hex', '#000000', 'grupo', 'primária'),
    jsonb_build_object('nome', 'Branco', 'hex', '#FFFFFF', 'grupo', 'primária'),
    jsonb_build_object('nome', 'Cinza claro', 'hex', '#F5F4F2', 'grupo', 'secundária'),
    jsonb_build_object('nome', 'Cinza escuro', 'hex', '#19191B', 'grupo', 'secundária'),
    jsonb_build_object('nome', 'Sombra 1', 'hex', '#DB0000', 'grupo', 'sombreamento'),
    jsonb_build_object('nome', 'Sombra 2', 'hex', '#B30000', 'grupo', 'sombreamento'),
    jsonb_build_object('nome', 'Sombra 3', 'hex', '#8A0000', 'grupo', 'sombreamento'),
    jsonb_build_object('nome', 'Sombra 4', 'hex', '#610000', 'grupo', 'sombreamento')),
  'fontes', jsonb_build_array(
    jsonb_build_object('nome', 'Teko Semibold', 'uso', 'principal, em caixa alta'),
    jsonb_build_object('nome', 'Mont', 'uso', 'redes sociais e preços'),
    jsonb_build_object('nome', 'Poppins', 'uso', 'apresentações'),
    jsonb_build_object('nome', 'Restaurant Menu Book', 'uso', 'sinalização')),
  'slogans', jsonb_build_array('Insistir, persistir e nunca desistir', 'Transformando vidas desde 1974', 'Muito mais tempo para você', 'O futuro confia em quem tem história', 'Dê asas à sua transformação'),
  'regras', jsonb_build_array('Logo mínimo: 64 px no digital, 20 mm impresso', 'Assinatura centralizada, no topo ou no rodapé', '@academiagavioes como assinatura'),
  'contato', '[e-mail redigido]'  -- o banco guarda a caixa de marketing da franqueadora (do manual); fora do git pela porteira
), cor = '#FF0000', atualizado_em = now()
where empresa_id = 'gavioes' and manual is null;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('marcas-manuais', 'marcas-manuais', false, 157286400, array['application/pdf'])
on conflict (id) do nothing;
-- sem policy em storage.objects para este balde: só o servidor (service_role) assina envio e leitura.
