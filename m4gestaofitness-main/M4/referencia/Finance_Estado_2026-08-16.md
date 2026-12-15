---
tipo: referencia
area: finance
---

# M4 Finance — estado em 16/08/2026 (noite)

Documento datado, apenas acrescenta. Não substitui os anteriores.

---

## 1. O que foi publicado hoje

Cinco publicações, todas com placares verdes e nenhuma alteração de número em tela.

1. **Correção do convite** — link em um parâmetro só (`?c=<tipo>.<hash>`, sem `&` para mensageiro cortar), três telas de falha distintas com motivo técnico à mostra, e os dois botões que se sabotavam viraram um: **"Enviar convite e copiar link"** (um clique, um token, e-mail + área de transferência).
2. **Gateway do Orion direto na OpenAI** — saiu do gateway do Lovable. Consumo real gravado por pergunta. Interruptor `app_flags.orion_ativo` no banco (desligar deixou de exigir build).
3. **Apresentação da resposta do Orion** — marcação de negrito renderizada (acabaram os `**` crus na tela), `explicarCriterios` com destaque no topo, tabela da simulação em três blocos, centavos fora de valores ≥ R$ 100 mil (só no chat), faixa de dois valores devolve duas colunas.
4. **Importador de contrato** — troca de cronograma atômica (`substituir_parcelas`), **6ª e 7ª conferências** (taxa e datas), PDFs arquivados em bucket escopado.
5. **Glossário do Orion** (`explicarTermo`) — 20 verbetes escritos à mão, número real junto quando existe campo, e recusa para termo fora da lista. **O modelo nunca redige definição financeira.**

Mais duas mudanças visuais: faixa da dívida sem o pontilhado (triângulo `▾` no rótulo) e a faixa "Já pago / Falta pagar / Total do compromisso".

---

## 2. Orion agora roda na conta da OpenAI do Gustavo

- Projeto **`m4-orion`**, isolado. Chave **`orion-m4-finance-2`**, permissão `Restricted` → só `Model capabilities: Request`.
- Saldo **US$ 20**, **recarga automática DESLIGADA** — o saldo é o teto absoluto.
- Segredo no Lovable: **`OPENAI_API_KEY`**.
- Modelos: roteador e escritor ambos em `gpt-5.6-sol`. A costura para trocar por função existe (`MODELO_ROTEADOR` / `MODELO_ESCRITOR`).

### Custo real medido (primeira vez no projeto)

| pergunta | entrada | cache | saída |
|---|---|---|---|
| "ola" (saudação) | — | — | — (não chama o modelo) |
| "como amortizar mais rápido" | 6.317 | 0 | 109 |
| "usando 80 a 100 mil por mês" | 9.845 | 0 | 846 |
| "essa é a forma mais rápida?" | 8.858 | 1.239 | 1.270 |

**Três conclusões que corrigem estimativas anteriores:**

1. **O cache não serve neste padrão de uso.** Os 95% de acerto vistos no teste eram artefato de rajada. No uso real, espaçado, deu 0%, 0% e 14%. **Riscar o cache da lista de otimizações.**
2. **A saída é ~metade do custo**, não a entrada. Na terceira pergunta: US$ 0,038 de entrada contra US$ 0,038 de saída. O alvo certo é o **escritor** (US$ 30/M de saída), não o roteador.
3. **`gpt-5.6-luna` está reprovado no roteador.** 101/161 — mas das 60 falhas, apenas **1 erro de ferramenta** e **0 de argumento**. As outras **59 foram streams cortados** (~37% das chamadas, HTTP 200 sem texto). O julgamento dele é quase perfeito; a entrega de JSON estrito não é.

---

## 3. Conferências do importador — calibração

Rodadas contra os **oito contratos reais** (todos Santander, 420 parcelas).

| | Pior diferença medida | Tolerância | Folga |
|---|---|---|---|
| Taxa, parcela isolada | 6,72% | 15% | 2,2× |
| Taxa, somatório do contrato | 1,42%–1,54% | 5% | 3,2× |
| Datas | 0 | mês exato | — |

Conferido de forma independente por consulta direta ao banco — os números batem.

**Desenho:** a tolerância da parcela é folgada porque o banco cobra por dias corridos (ruído aleatório); a do somatório é apertada porque erro de taxa é sistemático e não se cancela.

**Ponto cego residual:** erro de taxa **abaixo de 5% sistemático** passaria. Improvável (erro de leitura costuma ser catastrófico), mas não é cobertura total.

---

## 4. Segurança

- **Fechado hoje:** `_backup_extras_rdp_20260810` estava com RLS desligada e `anon` com SELECT/UPDATE/DELETE/TRUNCATE — 56 linhas, R$ 258.716,60 dos extras da RDP, abertas na internet. RLS ligada. **Não apagar a tabela: 9 das 56 linhas não existem mais em `extras`.**
- Conferido: **nenhuma tabela do projeto está com RLS desligada**.
- "Public Can Execute SECURITY DEFINER" — real como folga, **não explorável**: todas as funções checam `has_role(auth.uid(),…)` e recusam.
- **Nunca apertar "Try to fix all"** no painel de segurança do Lovable: reescreve políticas de acesso sozinho.
- **Pendente e não olhado:** 25 vulnerabilidades nas dependências (68 pacotes).

---

## 5. Convite — resolvido

O Cláudio **entrou pela primeira vez em 16/08 às 22:27** (`last_sign_in_at` estava nulo desde 11/08).

A causa raiz das semanas anteriores: o GoTrue guarda **um** token por pessoa; todo `generateLink` sobrescreve o anterior. Os dois botões lado a lado se matavam. Resolvido juntando em uma ação só.

**Efeito colateral aceito:** não dá mais para copiar o link sem também disparar o e-mail.

---

## 6. Pendências

**Do Gustavo, fora do código:**
- Confirmação de entrega de e-mail: `RESEND_WEBHOOK_SECRET` + registrar o webhook. **17 e-mails enviados na vida do Finance, zero com confirmação.** O webhook nunca disparou.
- SPF/DKIM/DMARC do domínio (o hotmail do Cláudio já engoliu convite calado).
- Guardar os PDFs dos contratos numa pasta própria.
- Título de capitalização: onde está registrado e qual a correção (R$ 300k no FGI 2 Milhões, R$ 60k no FGI 600K).
- Titular ≠ unidade: os oito contratos estão todos em Rio das Pedras, inclusive os dois "Aricanduva".

**Anotado para observar:**
- Na primeira rodada do roteador do glossário, o caso *"quando eu quito as dívidas?"* falhou e **não se repetiu** na segunda. Oscilação do modelo. Se falhar de novo em outra entrega, não é coincidência.

---

## 7. Combinado para a próxima sessão

### A. Fluxo de e-mail para sócios-investidores

**Item zero: a confirmação de entrega.** Sem ela, automatizar é falar sozinho em escala.

Ordem sugerida:
1. **Fechamento do mês com a parte de cada um** (não o resultado da rede — a participação dele). Gatilho: **o fechamento**, nunca uma data de calendário.
2. Distribuição, quando houver.
3. Posição da dívida — **trimestral**, não mensal.
4. Amortização registrada — por evento, só quando for grande.

**Não entra:** alerta operacional (máquina parada, lançamento faltando, EVO) — ruído para quem não opera.

**Dois formatos, não um.** Carlos, Cláudio e Pati têm a mesma composição (Aricanduva 33% + RDP 25%). **Leandro tem Taipas 100% além disso.** E-mail único da rede vazaria o Taipas do Leandro para os outros três.

### B. As duas animações do Orion

- **Espera (19px, durante a pergunta):** o cinturão aponta — dois traços saindo das pontas, dois pontos acendendo (Sirius e Aldebarã), ciclo 3,4s.
- **Abertura (118px, primeira vez que o chat abre na sessão):** a constelação se forma a partir do cinturão, assenta no logo, **roda uma vez**. Corta se a pessoa clicar no campo ou digitar.

**Descoberta:** o `OrionMark.tsx` já é o cinturão de Órion, e é **astronomicamente correto** — inclinação 35,5° contra 37,0° reais, espaçamento equidistante como no céu, ordem Alnitak–Alnilam–Mintaka correta. Existe também um `OrionLoading` pronto no código; **conferir se o chat chegou a usá-lo.**

---

## 8. Créditos do Lovable

Plano Pro, 800/mês, renova **25 de agosto**. Havia ~100 quando a noite começou. **"Daily build credits" é um pote separado do mensal** — quando o diário zera, o mensal continua disponível. Foi isso que travou o trabalho por engano no meio da tarde.

