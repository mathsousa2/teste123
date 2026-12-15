---
data: 2026-12-04
titulo: Conectores no app do Matheus IV, chaves do Google e da Anthropic, dois 400 da API corrigidos
estado: no ar
resumo: Google Agenda conecta pelo app (como o Muse); chaves criadas pelo Gustavo; o assessor respondeu pela 1ª vez em produção depois de dois limites de ferramentas estritas
area: assessor
tipo: build
---

- Conectores (main 9454f6a1): GET da porta do app traz `conectores` {agendaPropria, agendaM4, googlePronto, iaPronta}; POST `conectar_agenda` (mesmo link de uso único do «conectar minha agenda») e `desconectar_agenda`. App: Configurações › Conectores, abre o Google com expo-web-browser e relê ao voltar. Medido: conectou gustavo@m4gestaofitness.com.br.
- Google Cloud: projeto NOVO `m4-matheus-iv` (org m4gestaofitness.com.br), separado do `m4-concorrencia` dos Mapas. Calendar + Meet + Drive ligadas (Workspace Events não é usada no código). Consentimento Interno. Cliente Web «Matheus IV», retorno `https://m4gestaofitness.com.br/api/public/assessor-google-retorno`. Aceitar a política e criar o cliente (que mostra o segredo) foram cliques do Gustavo.
- Vercel Production: GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET, ANTHROPIC_API_KEY (Secret). Valores colados pelo Gustavo; conferidos só os nomes. A chave da Anthropic é da conta pessoal «Gustavo M's Individual» (chave «Matheus IV»). OPENAI_API_KEY continua ausente (só áudio do assessor e Orion).
- 🔴 ERRO MEU: o assessor nunca tinha chamado a API de verdade, e os limites das ferramentas estritas nunca foram medidos. Produção devolveu 400 em toda mensagem: primeiro «Too many strict tools (25), máximo 20» (corrigido em fe90051a: 6 de leitura sem strict), depois «28 parameters with union types (limit 16)» (corrigido em 97210e49: estritas só as 12 que propõem; as outras já validam com zod). O teste de ferramentas agora mede os três limites (20 ferramentas, 16 uniões, 24 opcionais). Lição: limite de API externa vira teste antes do primeiro uso real.
- Respondeu em produção às ~03h55 de 04/12.
- Reversibilidade: tudo reversível (tirar variáveis na Vercel, apagar o cliente OAuth/projeto no Google Cloud, `git revert` dos três commits).
- Pendente: chaves da Meta (WhatsApp), OPENAI_API_KEY opcional, testar o cartão Sim / Sim, sempre / Não com «marque uma reunião».
