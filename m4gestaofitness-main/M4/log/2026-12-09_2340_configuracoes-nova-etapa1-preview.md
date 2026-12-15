---
data: 2026-12-09T23:50:00Z
titulo: Configurações no padrão do hub — etapa 1 no preview (ramo configuracoes-nova)
estado: NO PREVIEW, falta «pode publicar»
resumo: Tela Configurações refeita no casco do hub; Meu perfil sai de /conta e entra em Configurações; ícone de perfil sai do trilho
area: area-m4
tipo: build
---

- **Decisão do Gustavo** — «Construir no M4 por etapas»; etapa 1 = Configurações (sem banco). Main só com «pode publicar».
- **Commit** `153e230a` no ramo `configuracoes-nova` (de `cffa1885`); `preview` avançado sem reescrever (`71d073b0`).
- **Equipe M4** (admin ou Matheus IV liberado): duas colunas Você / M4 Gestão Fitness + ficha marinho; **de fora**: lista ao lado + item aberto; celular de fora = cartões.
- **Meu perfil** (`src/components/configuracoes/MeuPerfil.tsx`): nome, Meus módulos, e-mail atual + trocar (link de confirmação do Supabase), senha. Foto, telefone e ficha RH ⏳ não feitos.
- **Redirecionamentos**: `/conta` → `/configuracoes?item=perfil|assessor|avisos` (leva `google`), `/perfil`, `/contas/perfil`, `integracao-assessor`; `assessor-google-retorno.ts` TELA = `/configuracoes?item=assessor`. Reversível: reverter o commit.
- **Pessoas e acessos** = a matriz antiga, agora como item; Integrações e Backup «em decisão».
- **Medição**: tsc 0 erros; vitest 170 arquivos / 2499 testes (no worktree, depois de `bun install --frozen-lockfile`; ⚠️ não medido em pasta limpa); build ok; tela-teste 0; porteira 0.
- ⚠️ **Não conferido na tela**: preview exige login; o Gustavo confere.
- ⏳ **Próximo**: sino no trilho (finance+legal+care); depois Pessoas e acessos novo e camada 2.
