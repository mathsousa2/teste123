---
data: 2026-11-23
titulo: Logos das marcas no Pátio e no Care — publicado a pedido («pode publicar ambos»); 0096 aplicada
estado: publicado por push no main (avanço direto do ramo patio-logos-marcas); 0096 APLICADA em São Paulo
resumo: tabela marcas_logos + bucket público marcas-logos; cadastro do logo em Cadastros base › Marcas (envio SVG/PNG, corte de margem, gera versão que falta, ajuste fino); opção A nas telas do Care; Pátio já com logos (tela, PDF, PNG, filtros, seletor no Exportar)
area: care, ferramentas/patio
tipo: build
---

- **Pedido:** «pode fazer no care também» + «pode publicar ambos» (23/11, na conversa). Opção A escolhida: logo no lugar do nome da marca, «[logo] · modelo».
- **Banco — 0096 (aditiva, APLICADA):** `public.marcas_logos` (chave única sem acento/espaço; claro/escuro com url, aspecto e «gerado»; otico 0,5–2; sem_silhueta; fonte). RLS ligado; `marcas_logos_read` (authenticated, true) e `marcas_logos_write` (care_can_edit_catalog). `revoke all from anon`. Bucket `marcas-logos` público, 2 MB, PNG/SVG, 3 policies (insert/update/delete com care_can_edit_catalog). Carga: 12 linhas → `/marcas/*`, todas com fonte. Medido depois: 12 linhas, rls=true, 2 policies, 3 policies de storage, bucket público, `supabase_migrations` em 0096. ⚠️ `authenticated` herdou TRUNCATE/REFERENCES/TRIGGER do default privileges, como as demais tabelas; não corrigido aqui.
- **Por que tabela própria e não coluna em care_brands:** lá a marca se repete por setor (Technogym ×3); e o Pátio usa marca digitada em equipamento próprio. Liga pelo nome normalizado.
- **Código (9ab44baa):** `logos.ts` (banco por cima do registro em código), `useLogosMarcas.ts` (1 leitura por sessão, sem React Query — a tela do Pátio roda em teste sem provedor; 3 testes quebraram com React Query e voltaram), `processarLogo.ts` (corte de margem PNG/SVG, recusa SVG com script/evento/foreignObject/link externo, gera versão trocando só neutros), `LogoMarcaDialog.tsx`, `MarcaLinha`. Telas: cartão do catálogo, cartão da máquina, coluna Marca, ficha, PendingProductsInbox, página do QR (versão escura forçada), ordenar por marca agrupa com logo (grade e lista).
- **Não entra:** etiquetas impressas; campos de escolher marca.
- **Medido na pasta limpa (git archive 9ab44baa):** build ok; vitest 140 arquivos / 2076 testes (+1/+5 sobre 139/2071 de 206f0edb). tsc limpo.
- **NÃO medido antes de publicar:** as telas logado — o Chrome da sessão não tem login na Vercel (preview) e eu não faço login. Conferência na produção depois do push.
- **Reversibilidade:** código por revert; 0096 volta com drop da tabela, policies e bucket enquanto ninguém enviar arquivo pelo Care (depois, voltar apaga o que foi enviado — decisão dele).
