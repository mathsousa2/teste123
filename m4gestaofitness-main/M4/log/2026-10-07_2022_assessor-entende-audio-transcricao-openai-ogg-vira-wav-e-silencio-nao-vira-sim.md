---
data: 2026-10-07 20:22 UTC
titulo: Assessor do WhatsApp entende áudio — transcrição pela OpenAI, a nota de voz (ogg) vira WAV antes de ir, silêncio nunca vira «sim»; 1.709 testes na pasta limpa (+33)
estado: NÃO no main — ramo assessor-whatsapp (663c7abe, depois de 59d1362f e 8833a45c), sem push; nenhuma migration nova
resumo: nota de voz é baixada da Meta, decodificada (ogg-opus-decoder, WASM) para WAV 16 kHz mono e transcrita pelo gpt-transcribe; o texto segue o caminho do digitado, inclusive o «sim» que confirma; silêncio é barrado antes da API; resposta abre com «🎤 Entendi: …»; suíte 114+3 arquivos · 1.709 testes = 1.676 + 33
area: integracao
tipo: registro
---

- **Pedido do Gustavo (07/10)**: «preciso que esse assessor aceite/entenda receber áudios e tenha transcrição automática».
- **Decisões dele (07/10)**, pelo questionário:
  - **Fornecedor**: OpenAI (Groq e Google Speech-to-Text foram as alternativas).
  - **«Sim» falado**: confirma a proposta, pela mesma régua do texto.
- ⚠️ **Erro meu na pergunta**: escrevi que a OpenAI «aceita direto o formato do WhatsApp (ogg/opus)» e ofereci o `gpt-4o-mini-transcribe`. Conferido depois no guia oficial (07/10), as duas afirmações estavam erradas: o modelo recomendado agora é o **`gpt-transcribe`**, e a lista de formatos é mp3, mp4, mpeg, mpga, m4a, wav e webm, **sem ogg**. Na referência da API, a lista de formatos nem aparece. As fontes de terceiros se contradiziam (uma diz que o Whisper aceita ogg). Fiz duas coisas:
  - não apostar no ogg: o código decodifica o Opus e envia WAV, que está em toda lista;
  - usar o `gpt-transcribe`, com os parâmetros conferidos no guia (`languages[]=pt`, `keywords[]`, resposta em `text`).
- **O caminho do áudio**:
  1. O webhook passa a extrair `audio.id` e `mime_type`.
  2. `downloadWhatsAppMedia` baixa em dois passos (`GET /{media-id}` devolve a URL curta, `GET url` devolve os bytes), com o `META_WA_TOKEN` de sempre e limite de 16 MB.
  3. `prepararAudio` decodifica ogg/opus com o `ogg-opus-decoder` (WASM, sem ffmpeg, que a Vercel não tem), junta os canais, reamostra de 48 para 16 kHz pela média de 3 e codifica WAV PCM 16 bits mono. mp3, m4a, wav e webm encaminhados vão direto; AMR e AAC são recusados como formato.
  4. `transcrever` chama a OpenAI.
  5. A transcrição é gravada em `assessor_mensagens.texto` e segue `responder()` como se tivesse sido digitada.
  - O ÁUDIO NÃO É GUARDADO.
- 🔴 **Silêncio não vai para a transcrição.** Pico abaixo de 0,02 ou menos de 0,3 s param antes da API. Modelo de transcrição inventa texto em áudio mudo, e como o «sim» falado confirma, áudio sem voz não pode ter chance de virar «sim».
  - Pelo mesmo motivo, não mandei `prompt` (texto de contexto puxa o modelo a escrever o que o contexto sugere); só o idioma e os nomes da casa.
  - Transcrição vazia também cai como silêncio.
  - **Mutação**: com `PICO_MINIMO = 0`, o teste «silêncio NÃO vai para a transcrição» falhou. Voltou para 0,02.
- **Eco**: a resposta a um áudio abre com «🎤 Entendi: «…»» (cortado em 280 caracteres), para a pessoa ver o que foi entendido antes de confirmar qualquer coisa. Silêncio, formato, mais de 10 min e falha têm resposta própria, sem passar pelo modelo. A falha marca a entrada como `erro`; as outras, como `respondida`.
- **Régua do «sim» ampliada para a fala**:
  - confirmam: «Sim, pode marcar.», «Pode confirmar.», «Tá bom.», «Tá certo.», «Sim, confirmo.»;
  - descartam: «Melhor não.», «Não, pode deixar.»;
  - «Pode deixar.» sozinho continua ambíguo e NÃO decide.
- **Fixtures**, sem dado de ninguém:
  - `voz.ogg`: a voz sintética do macOS (Luciana) dizendo «Marca reunião com o contador amanhã às três da tarde.», 3,78 s;
  - `silencio.ogg`: 2 s de zeros.
  - O `afconvert` grava Opus em CAF mas falha em Ogg (`'fmt?'`), então escrevi um remux CAF→Ogg (RFC 7845) no scratchpad. O `afinfo` do macOS leu as duas como Ogg/Opus válidos.
  - O decodificador devolveu **181.260 amostras = 181.572 − 312 de pre-skip**, 0 erro, 18 ms.
- **Bundle**: o decodificador (91 KB) e o módulo opcional de melhoria de voz dele (4,1 MB, não usado) vão para a função do servidor; no pacote do navegador entram 0. A função tem 21 MB (limite da Vercel: 250 MB).
- **Régua**:
  - worktree: `tsc` 0; 117 arquivos · 1.738 testes.
  - **Pasta limpa do `663c7abe`: 114 passam + 3 não carregam (o `cheerio` de sempre), 1.709 testes = 1.676 + 33**, exato. Os 33 novos: 9 de áudio, 1 do webhook, 12 de «sim»/«não» falados, 11 do núcleo.
  - `tsc` na pasta limpa: só os 4 erros do `cheerio`, idênticos aos da base.
  - Porteira com 0 bloqueio; `routeTree` com 0 `tela-teste`.
- **O que falta, do Gustavo**: uma 8ª variável na Vercel, `OPENAI_API_KEY` (segredo), já listada na tela do assessor. Com ela, o §5 iria para 17 variáveis.
- **Não medido**:
  - transcrição de verdade, porque não há chave e não lido com credencial. O primeiro áudio real é o teste;
  - o tempo total por áudio (download, decodificação, OpenAI, Claude, Google) contra o tempo máximo da função na Vercel. O conector da Vercel não enxergou o projeto.
- **Privacidade**: a voz da equipe passa pela OpenAI (fornecedor nos EUA) e não fica no M4. Pela política da API, a OpenAI não treina com o que recebe; vale o Gustavo confirmar a retenção na conta dele.
- **Reversibilidade**: porta. Nenhuma migration nova, e o código está num ramo sem push. Sem a `OPENAI_API_KEY`, todo áudio responde «Não consegui transcrever…» e o texto segue funcionando.
