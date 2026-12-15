---
data: 2026-12-08 21:46 UTC
titulo: Rebranding interno de todos os módulos pelo kit final (M4 2) e endereços /contas /zelo /acordo — 170 arquivos / 2.499 testes na pasta limpa
estado: NÃO no main — ramo rebranding-interno (502f045d), no preview.m4gestaofitness.com.br; aguarda «pode publicar»
resumo: Contas/Zelo/Acordo/Equipe/Insumo com cores, símbolo e tipo do BRANDBOOK M4 (claro e escuro), e-mails e PDFs claros; /finance→/contas, /care→/zelo, /legal→/acordo com 301 permanente; suíte 169/2495 → 170/2499
area: infra
tipo: registro
---

- **Pedido (Gustavo, 08/12):** rebranding interno em todos os módulos e telas, seguindo fielmente `~/Downloads/M4 2/11. Manual de Marca/BRANDBOOK M4.pdf`. Depois: trocar `/finance` por `/contas`, «assim como os outros módulos».
- **Fora, com o «ok» dele:** Projetos (grafite fixo), a etiqueta física da máquina (MachineQrLabel, etiquetaOficial, labelSpecPdf, labelColors) e as telas `tela-teste-*`.

## O que mudou
- **Cores por módulo viraram campo** `cores` no `registry.ts` (acento, tinta para texto, acento do escuro, fundo e símbolo do ícone, positivo). O `FaviconSwitcher` as escreve como `--mod-*`, e o `area.css` as lê. Nada de `if (modulo)`.
- **Contraste (WCAG):**
  - Claro: botão na cor viva do kit com texto branco. Texto na cor do módulo usa a «tinta» (`--primary-tinta`), porque a cor viva como texto dava ~3,5:1.
  - Escuro: a cor do kit clareada, com texto marinho.
- **Ícone de módulo:** é o símbolo do kit (`public/marca/modulos/<key>.svg`) como máscara, sobre o quadrado no tom escuro da paleta. Os ícones de PWA e o splash são gerados por `scripts/build-modulos-icones.mjs`; os scripts antigos saíram.
- **Tipografia:** Sora nos títulos, Manrope no texto. Os Projetos continuam em Montserrat (`--font-cena-projetos`).
- **E-mails, PDFs e xlsx** passaram para o claro: fundo #E5E1DA, Manrope.
- **Tela de carregamento** de Contas, Zelo e Acordo refeita no kit.
- **Halter fora dos ícones do Zelo** (o manual diz «sem halteres»): chave e ferramenta em Equipamentos, engrenagem em Máquinas.
- **Endereços:** rotas renomeadas.
  - `src/lib/modules/enderecos.ts` responde 301 permanente dos antigos para os novos, levando junto o resto do caminho e a query.
  - `/care/fotos` e `/care/modelos-3d` (arquivos estáticos) não mudam.
  - O leitor de QR aceita `/zelo/m/` e `/care/m/`, porque as etiquetas impressas são para sempre.
  - O `id` dos manifestos foi mantido (`/finance`, `/care`, `/legal`) para o celular não tratar o app instalado como outro app. Só `start_url` e `scope` mudaram.
- **Supabase Auth (lido no painel, sem mudar nada):**
  - Site URL é `http://localhost:3000` e a lista de endereços de retorno está vazia.
  - Os convites não dependem dela: o link que sai é nosso, com o `hashed_token`, e `verifyOtp` roda na tela.
  - ⚠️ Pendência: a Site URL deveria ser o domínio de produção. Mudar é configuração de conta, então é ato dele.
- **Banco:** só guarda ids e caminhos de foto/3D (`/care/fotos/...`). Nenhuma tela é endereçada por URL gravada, e nada mudou no banco.

## Medições
- Pasta limpa (`git archive` + `bun install --frozen-lockfile`) em `502f045d`:
  - tsc limpo
  - **170 arquivos / 2.499 testes** (antes 169 / 2.495; +1 arquivo `enderecos.test.ts` com 4 testes)
  - build ok
  - `tela-teste` no routeTree = 0
- Preview conferido no Chrome em claro e escuro: Contas › Lançamentos, Zelo (início, Rio das Pedras, Mapa) e Acordo › Contratos. O ícone novo foi servido em 3 leituras seguidas.
  - ⚠️ O `curl` recebe 302 do SSO da Vercel; só o Chrome logado mede.

## Erros do assistente
- **Autoria errada nos commits:** cherry-pick e merge saíram com o autor do clone (Gustavo). Corrigi com `--amend --reset-author` e identidade Claude, porque outro autor deixa o deploy Blocked na Vercel.
- **Quase apaguei os tokens dos Projetos:** a troca no `area.css` pegou o bloco do projeto, que também usa `var(--verde)`. Depois, os canvases dos Projetos leem `--iron-0`, `--brand-off` e `--font-display` do `:root`. Os três foram restaurados.
- **Falha atribuída errado:** os agentes relataram como «pré-existente» a falha do `avisoDeAcesso.test.ts`. Era a minha mudança do e-mail para o claro. Medida e corrigida no teste.
- **Telas da 1ª entrega não conferidas:** o primeiro preview foi entregue sem conferir as telas do módulo. Ele viu o splash vermelho antigo do Finance.

## Reversibilidade
- Tudo é código num ramo. Voltar é não fazer o merge, ou reverter o merge.
- **Os 301 depois de publicados são quase um alçapão:** navegadores guardam o 301 em cache. Se um dia `/contas` voltar a ser `/finance`, quem já visitou vai continuar sendo mandado para `/contas` até limpar o cache. Por isso o 301 sai com `max-age=3600`.
- PWAs instaladas: o `id` foi mantido, então o app não duplica. O `start_url` novo passa pelo 301 de qualquer jeito.

## Pendências
- «pode publicar» do Gustavo para o main.
- Projetos e reescrita de textos pelo tom de voz: oferecidos, sem resposta.
- Site URL do Supabase Auth (localhost:3000) a corrigir por ele.
