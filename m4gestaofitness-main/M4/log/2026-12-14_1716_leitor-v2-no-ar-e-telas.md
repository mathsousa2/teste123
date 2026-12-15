---
data: 2026-12-14
titulo: Leitor de contratos v2 — no ar na Fly em teste, banco 0285/0286, telas de busca e sugestão no preview
estado: em teste
resumo: v2 (m4-worker-leitor-v2, gru) lê só documentos leitor='v2'; OCR 3200 + suspeitas + 2ª leitura Haiku leva o gabarito de 78% a ~95% por US$ 0,005/7 págs; busca e «parece X» no preview
area: legal
tipo: build
---

- Projeto e medições completas: `~/Downloads/m4-leitor-v2` (PROJETO.md, DECISOES.md D1–D22, medicoes/ rodadas 1–7).
- Banco (aplicado pelo MCP, 14/12): 0285 `leitor_v2_colunas_e_funcoes` (aditiva; revoke explícito de anon/authenticated)
  e 0286 `leitor_v2_convivencia_v1_v2` (`legal_worker_pegar` só pega `leitor='v1'`, padrão de todos). Reversível:
  drop das funções/colunas novas; recriar `legal_worker_pegar` sem o filtro.
- Fly: `m4-worker-leitor-v2` (gru, shared-cpu-1x 1 GB), segredos copiados do v1 com autorização do Gustavo.
  Extração DESLIGADA no v2 (o v1 segue extraindo).
- Medição na Fly (gabarito 142 trechos): OCR 78,2%; com 2ª leitura Haiku 5.5 o Claude lê certo 24 dos 31 perdidos
  e 23 vão a conferência; US$ 0,005 por 7 páginas. Haiku = Sonnet = Opus no que importa. ocrmypdf não ganhou na Fly.
- Contrato de TESTE na RDP: 59c599c5 («TESTE leitor v2 — cópia da COF»), doc 6e902bb3 leitor v2. Não apagar
  (regra do banco): arquivar quando o Gustavo terminar de olhar.
- Telas (ramo `leitor-v2-telas`, no preview em eaaad75d): busca nas páginas (Consolidado do Acordo, `legal_buscar`)
  e, na cadeia, selo «leitor novo» + «Pelo texto, parece …» (só sugestão). Tela NÃO conferida por mim (Chrome
  desconectado). tsc/vitest na pasta limpa: main+ramo 170/2.499 ok; preview+ramo 200/2.752 ok.
- Pendente: destaque do trecho na página (precisa da extração v2 ligada), link de envio do PDF pesquisável no
  upload, ligar a extração v2, decidir quando novos uploads vão ao v2.
