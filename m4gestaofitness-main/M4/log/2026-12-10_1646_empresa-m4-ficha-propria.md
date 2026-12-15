---
data: 2026-12-10 16:46 UTC
titulo: A M4 é empresa, não unidade — ficha própria em Configurações › Empresa (0205) preenchida pelo cartão CNPJ e pelo CCM (0206); cache persistido escondia a ficha
estado: NÃO no main — ramo configuracoes-nova (43ef3c41, 8e0ffc6a, 4491892f); preview avançado; 0205 e 0206 APLICADAS
resumo: m4_empresas ganha razão/CNPJ/IE/IM/regime/endereço/certificado; «Escritório» sai de Unidades; ficha medida no preview com CNPJ 69.806.065/0001-25 e CCM 0.563.964-6, falta só o regime; bug: React Query persistido no IndexedDB (24 h, stale 5 min) mostrava a ficha vazia
area: metodo
tipo: registro
---

- **Decisão do Gustavo (10/12)**: «m4 tem que ter "Empresa" aqui … e não através de unidades. e não quero o tratamento de unidade para m4, porque a m4 é empresa e não unidade de academia». Substitui a minha proposta A (Sede em `units` marcada «não é academia») — **erro meu de enquadramento**: eu tinha tratado a M4 como mais uma unidade.
- **Medido antes**: a linha «Sede» de `m4_unidades` estava vazia e nada apontava para ela (atuações, cadastros, vínculos, contas, sistemas, horários = 0). Fica guardada; só sai da tela.
- **0205**: colunas da ficha em `m4_empresas` (CHECKs de CNPJ 14 dígitos, CEP 8, UF 2). **0206** (dado): preenchido pelos documentos em ~/Downloads/M4 Doc's — Comprovante CNPJ (26/10/2026) e FDC/CCM da Prefeitura (27/10/2026); dígitos do CNPJ conferidos. Só preenche o vazio (coalesce). Sem fonte → vazios: regime tributário, IE, certificado A1. E-mail e telefone do cartão NÃO foram gravados.
- **Tela**: item «Empresa» no grupo M4 Gestão Fitness (`itens.tsx`, `EmpresaM4.tsx`, `empresa.functions.ts`, só admin); bloco «Escritório · faltam 3» removido de Unidades. Medido no DOM do preview: todos os campos preenchidos, selo «Faltam 1: regime tributário».
- 🔴 **Bug achado medindo**: a ficha aparecia vazia mesmo com o banco certo. Causa: `PersistQueryClientProvider` grava o cache no IndexedDB (maxAge 24 h) e o `staleTime` padrão é 5 min — a leitura feita antes da 0206 ficou valendo e nem houve requisição (medido: o id da função não aparecia em `performance`). Correção: `staleTime: 0` na ficha Empresa e no «Contrato no M4 Acordo». ⚠️ Outras fichas de cadastro podem ter o mesmo defeito — não varri.
- ⚠️ Pelo caminho perdi tempo culpando o cache do PostgREST (dois `notify pgrst`) antes de medir a requisição — lição: medir se a requisição sai antes de suspeitar do servidor.
- **Parte 2 (contratos da M4 no Acordo, sem unidade)** ainda não feita.
