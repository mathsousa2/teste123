---
tipo: referencia
area: metodo
---

# M4 — Estante de sugestões (conferência 25/07/2026)

> Ideias aprovadas para "a estante": não são para agora, mas não podem se perder.
> Origem: sugestões pós-auditoria completa do Care. Triar quando houver janela.

## PRÓXIMO NA FILA

### M4 Care → ÁREA ESTRUTURA (Gustavo: começar em 36–48h a partir de 25/07 ~17h)
- **Situação hoje**: a rota `/care/estrutura` existe e o controle de acesso já distingue "equipamentos" × "estrutura" (`getCareAreas`), mas a TELA é um "em breve" (`CareEstruturaComingSoon`, 81 linhas).
- **Sistema de estofados (referência pedida pelo Gustavo)**: hoje é só uma linha — o chip "Estofado rasgado/solto" no Report faz `symptoms.includes("estofado")` → selo roxo "Encaminhada à gestão" + o técnico vê "aguardando gestor" em vez dos botões de resolver (care.equipamentos.tsx:6410, 6474, 6512). NÃO há roteamento real para outra área nem fila separada.
- **Pedido do Gustavo (25/07)**: sistema de manutenção de ETIQUETAS igual ao dos estofados — sinaliza pelo Report, mas toda a resolução acontece em Care Manutenção → Estrutura; ao reportar, sincroniza com o Report da Estrutura, assim como estofados.
- **Dependência**: isso pressupõe a Estrutura existir como tela com fila própria. Definir no início do build: o que a Estrutura cobre além de estofados e etiquetas (elétrica, hidráulica, pintura, extintores/AVCB, caixa d'água, dedetização — conforme o blueprint de 07/07).

## NA ESTANTE — AGUARDANDO

### 1. Central de Módulos como TELA editável (Gustavo, 25/07: "depois pensamos nisso, deixe anotado")
- **Contexto**: o registro central já existe como CÓDIGO (`src/lib/modules/registry.ts`) e é invisível. A ideia é virar tela no Painel gerencial (mockup feito e aprovado visualmente em 25/07).
- **Ganho principal e imediato**: transformar a trava `CARE_OPEN` (hoje constante no código, exige build para mudar) num INTERRUPTOR de abrir/fechar módulo.
- **Fácil de tornar editável**: nome, subtítulo, descrição do card do Hub, cor principal, status (ativo/em breve/futuro), ordem no Hub, remetente e assinatura de e-mail.
- **Médio (fase 2)**: editor de TEMPLATE DE E-MAIL — os e-mails saem pelo próprio app via **Resend**, com assunto e corpo escritos no código (`invite.functions.ts:624` — "Você foi convidado para o M4 Care — …"), então é editável de verdade. Precisa de marcadores ({nome}, {unidade}, {link}), prévia, validação de que o {link} não foi apagado e "restaurar padrão".
- **NÃO fazer por tela**: ícones. Cada módulo tem ~6 arquivos (SVG do favicon + 180/192/512/maskable + manifest); trocar pela tela exigiria gerar todos os tamanhos e brigar com o cache agressivo de ícone de PWA. Ícone continua sendo arquivo trocado por build.
- **Consequência arquitetural**: o registro precisa migrar de arquivo TS para TABELA no banco, com os valores do código como padrão de fábrica (permite "restaurar padrão"). Adiciona cache/consulta.
- **Sequência sugerida**: versão enxuta primeiro (nome, cor, descrição, status, interruptor); template de e-mail depois.

### 2. Controle de aplicação das etiquetas (adiado pelo Gustavo em 25/07)
- **O que é**: duas marcações por máquina — "etiqueta impressa" e "etiqueta aplicada (colada)".
- **Para que serve**: com 175 etiquetas em 2 andares e colagem feita aos poucos por mais de uma pessoa, responder "quantas faltam?" e "a 087 já foi?" sem caminhar pela academia. Dá barra de progresso, lista do que falta por andar, reimpressão só do que falta, e data de aplicação como referência quando uma etiqueta descolar cedo.
- **Como seria**: colunas `label_printed_at` e `label_applied_at` em care_machines + botões no Painel de Etiquetas; marcação rápida escaneando o próprio QR ao colar.
- **Status: NÃO agora — retomar se a colagem começar a se perder.**

### ✅ CONSTRUÍDOS em 25/07
- **Registro central de módulos** (código): `src/lib/modules/registry.ts`; Hub e FaviconSwitcher consomem dela. Pendente: adoção nos e-mails, server.ts e care.index (fazer quando o próximo módulo nascer — corrige de quebra o bug antigo "e-mail de convite sai como Gym Finance").
- **Batimento da sincronização offline**: tabela `care_device_sync` + `SyncHealthCard` na home da gestão (só aparece quando há registro preso).
- **Painel de Etiquetas**: aba "Etiquetas" no Painel gerencial (só admin/GG/gerente da unidade), com filtros (andar/setor/marca/busca), seleção múltipla, modos RGB/CMYK/Pantone com a ficha da gráfica na tela, prévia ao vivo, ZIP de selecionadas/todas (+ ESPECIFICACAO.txt, sangria 3 mm nos modos de gráfica) e folha A4 de conferência. Botões removidos do mapa; "Baixar etiqueta" mantido na ficha da máquina.

## ETIQUETA — pendência técnica em aberto
Falta conferir, com uma etiqueta gerada pelo app JÁ com Poppins, se o número está mesmo ~1,5 mm mais baixo que o modelo oficial (a medição anterior foi feita numa simulação com peso de fonte errado, pode estar contaminada). Se confirmar, compensar usando a métrica real do glifo (`actualBoundingBoxAscent`) em vez do topo da caixa da fonte.
Pantone de referência: **143 C (âmbar) + Black 7 C em dupla passagem (preto quente)** — ΔE 0,8 contra a arte original. Alternativa de âmbar: 2010 C (matiz mais exato, porém mais saturado). O PDF "oficial" da gráfica está, na verdade, em RGB (82 operadores rg, zero k) apesar de a ficha dizer CMYK.

## DEMAIS SUGESTÕES (aguardando triagem)
1. **Processo**: toda mudança de banco via migration versionada (lição do SEC-01) · backup automático semanal via tarefa agendada do Cowork · conferência/auditoria mensal automática.
2. **Arquitetura**: quebrar care.equipamentos.tsx (12.213 linhas / 556 KB) em módulos por aba · FKs faltantes nas colunas *_by (ON DELETE SET NULL).
3. **Operação**: push notifications reais no PWA (web push/VAPID; Android + iOS 16.4+) para preventiva vencendo e máquina interditada.
4. **Produto**: ronda otimizada (agenda do técnico ordenada pela posição no mapa) · consertar×trocar com custo acumulado vs valor de nova · carência gamificada (meta de série/cor das 175 máquinas até 23/08).
5. **Custos e ponte financeira**: custos da manutenção saem do stand-by seguindo Care→Supply→Finance. Independente disso: chave EVO pro Vault do Supabase · "botão de desligamento" único de pessoa (offboarding que limpa papéis Care + Finance + convites de uma vez).

## DECISÃO DE ARQUITETURA REGISTRADA (Gustavo, 25/07)
**Compras do Care → M4 Supply → M4 Finance.** As compras NÃO vão do Care direto pro Finance. O fluxo de compras que existe hoje dentro do Care é o embrião do Supply e deve migrar pra lá quando o módulo nascer — ao ativar custos, NÃO ligar Care→Finance direto; desenhar já no formato Supply.

## Decisões pendentes do Gustavo (sem pressa)
- Números das regras de preventiva (semântica prazo/aviso vs combinado 7/15, 33/40, 159/180)
- Leandro: deve ter papéis Care? (7 convites aceitos, 0 papéis, perfil suspenso)
- Lista de engraxamento da musculação (anilheiros com rolamento)
- Percentuais reais de sociedade (RDP 85% / ARI 33% após remoção do gestor.teste)
- Semântica sem_rastro × auditoria (doc diz "com auditoria", código não audita de propósito)
- **Finance**: reativar investidores no portal? · filtro da importação EVO (só "Deposit" hoje) · mês 0-indexed documentar
- **Estrutura**: escopo da área (o que cobre além de estofados e etiquetas)

## Dados de referência (medidos 25/07)
Código: ~3 MB / 47.172 linhas próprias · Banco: 16 MB · Fotos: 50 MB (91 objetos, média 565 KB) · Bundle estimado: 1–2 MB no 1º acesso (PWA cacheia depois).

