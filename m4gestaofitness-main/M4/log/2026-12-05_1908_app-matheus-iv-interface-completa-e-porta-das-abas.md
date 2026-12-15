---
data: 2026-12-05
titulo: App do Matheus IV — interface completa e porta das abas (ramo assessor-app-telas)
estado: ramo, não publicado
resumo: porta /api/public/assessor-app ganha pendências, preferências e resumos enviados; o app (repo local m4-matheus-iv, cd6423e) ganha as 5 abas e todas as Configurações do mockup v7
area: assessor
tipo: build
---
- Porta (345a87fb): GET passa a mandar `tarefas` (abertas), `preferencias` (+ lembrete padrão) e `resumos` (últimos 20 avisos resumo_* enviados, texto = saída gravada até 5 min depois, ou `completo`).
- POST novos: `tarefa_feita {id}` (mesma regra do botão do WhatsApp: recorrente pula, outra fecha; só da própria pessoa) e `preferencias {campos}` (validado em `preferenciasDoApp`; «agenda inteira» só dono).
- Sem migration. Testes: canal-app.test.ts 2 → 4 (+2). tsc limpo.
- App: abas Conversa/Resumos/Ideias/Metas/Biblioteca; Configurações com Conectores (catálogo inteiro; só Google Agenda e WhatsApp funcionam, resto «Em breve»), Canais, Quando eu falo, Notificações (hoje só WhatsApp), Aparência (cor da conversa, avatar), Vestuário (5 polos recoloridas do retrato oficial), Bloqueio (expo-local-authentication), Dados, Ajuda, Conta.
- O app tolera a porta antiga (abas novas vazias) — pode ir para o celular antes da publicação.
- Fora: metas com submetas (precisaria tabela nova), notificação push, Arquivos da Biblioteca, conectores além da agenda.
- Reversibilidade: ramo sem migration; reverter = não fazer merge.
