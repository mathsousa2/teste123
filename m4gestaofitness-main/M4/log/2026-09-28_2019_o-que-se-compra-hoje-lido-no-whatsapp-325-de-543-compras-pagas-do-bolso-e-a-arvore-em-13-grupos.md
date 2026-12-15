---
data: 2026-09-28 20:19 UTC
titulo: O que se compra hoje, lido em cinco conversas de WhatsApp — 325 de 543 compras em 12 meses pagas do bolso de funcionário (R$ 23.441,65 escritos, 164 com valor só na foto), a árvore em 13 grupos e 39 subgrupos e R$ 37,7 mil sem linha na DRE
estado: MEDIDO, NADA IMPLEMENTADO — referência em `M4/referencia/Supply_Itens_do_WhatsApp_2026-09-28.md`; extração (1.806 eventos, sem nome) em `~/Downloads/M4_WhatsApp_Compras/`, fora do repositório; recortes mascarados apagados; nada no banco nem em src/
resumo: grupo de compras + 4 conversas privadas do financeiro, lidas por 4 agentes sobre recortes mascarados com as réguas da porteira e somadas por script (1.806 eventos, 0 inválido, as 4 somas de reembolso batem com o relatório); 12 meses: 543 compras, 325 (60 %) reembolsadas a funcionário, 36 % sem item no texto, R$ 37,7 mil em subgrupo sem linha na DRE; 221 pagamentos de folha variável também correm no WhatsApp; 6.791 áudios e 4.457 fotos não lidos
area: supply
tipo: registro
---

- **O pedido:** o Gustavo passou as conversas do financeiro no WhatsApp para achar os itens e pensar grupos e subgrupos
  do catálogo do Supply. Cinco `.zip`: o grupo de compras (criado como «LOCOMOÇÃO», renomeado «UBER/COMPRAS») e quatro
  conversas privadas do financeiro, com a gerente, o «consultor», o contato «Taipas» e um professor.
- **O caminho até o arquivo:** o WhatsApp do Mac deixa a exportação em `~/Library/Containers/…/tmp`, e o macOS
  **nega a leitura até fora do sandbox** («Operation not permitted» — é a proteção de dados de outros apps, não o
  sandbox do terminal). `open -R` mostrou os quatro `.zip` selecionados no Finder e o Gustavo arrastou para Downloads.
- **Máscara antes de ler:** nome de quem escreve vira papel; CPF, chave PIX, telefone e agência/conta viram marcador
  pelas réguas da porteira (importadas, não copiadas), testadas num caso inventado antes de tocar em conversa real.
- 🔴 **Erro meu 1 — a máscara juntava as linhas da mensagem DEPOIS de mascarar:** a chave PIX escrita na linha de baixo
  do «Pix:» não casava nenhuma régua (elas não atravessam quebra de linha) e reaparecia inteira depois da junção — a
  porteira achou **9 bloqueios e 31 «ver»** nos recortes. Refeita na ordem certa (juntar, mascarar, e qualquer 9+ dígitos
  sem espaço, barra ou vírgula vira marcador), com casos sintéticos para linha de baixo, CPF, agência+conta, valor, data e
  CNPJ: **0 bloqueio, 0 ver**.
- 🔴 **Erro meu 2 — nome de terceiro dentro do texto não é pego por régua:** a máscara por nome só cobria quem escreve;
  folguista, aluno e prestador citados ficaram nos recortes (os agentes avisaram; uma amostra que imprimi trouxe dois
  primeiros nomes de prestador para a conversa). Os recortes ficaram só na pasta temporária e **foram apagados**, junto
  com os arquivos de trabalho dos agentes; no cofre entra só agregado.
- ⚠️ **Erro meu 3 — duas réguas minhas que acusavam errado:** a de duplicata (mesmo valor, ≤ 3 dias, conversa diferente)
  acusou 9 diárias de folguista de valor redondo — pessoas diferentes, não pagamento repetido; ficou só para compra
  (3 duplicatas, R$ 453). E a conferência final de nome na extração acusou 90 eventos por «marketing», que está no nome
  de exibição de um membro do grupo — a lista de palavras de nome precisa tirar palavra de papel.
- **Leitura:** quatro agentes em paralelo, formato fixo por evento; **1.806 eventos, 0 linha inválida**; as quatro somas
  de reembolso relatadas bateram com o script (R$ 3.768,66 · R$ 10.639,25 · R$ 2.175,60 · R$ 21.727,06).
- **Papéis descobertos pelo conteúdo, não pelo nome do contato:** o «consultor» é o gerente operacional de ARI e, desde
  abr–mai/2025, de RDP; o contato «Taipas» é o gerente administrativo de RDP; o «professor de ARI» tem base em RDP; a
  gerente é de Taipas e faz hoje a folha das três unidades. No grupo, G1 é o financeiro (44 das 45 aprovações).
- ⭐ **O «antes» que o extrato não mede** (12 meses, 01/10/2025 → 28/09/2026, só compras): **543 compras, 325 (60 %)
  pagas do bolso e reembolsadas**, 157 direto ao fornecedor; **R$ 23.441,65 escritos** em 158 reembolsos, **164 com valor
  só na foto**; 18 a 40 reembolsos por mês; por papel: gerência 113, marketing 56, recepção 46, manutenção 29,
  professores 21, **sócio 13** (R$ 3.669,95).
- ⭐ **36 % das compras (196 de 543) não dizem no texto o que foi comprado** — 127 com item só na foto, 69 com cupom
  misturado. É exatamente o que o «Novo pedido» com catálogo resolve.
- ⭐ **A árvore: 13 grupos, 39 subgrupos**, por regra (616 nomes de item, 0 sem regra ao fim): Manutenção predial (112
  compras, R$ 25,0 mil) · Marketing, eventos e brindes · Uniformes e EPI · Manutenção de aparelhos · Locomoção e frete ·
  Equipamentos e móveis · Limpeza e higiene · Tecnologia e sistemas · Escritório e recepção · Climatização · Segurança e
  controle de acesso · Acessórios de treino · Copa e primeiros socorros. **R$ 37.707,53 (155 compras) caem em subgrupo
  sem linha na DRE** — a D7 ganha número.
- 🔴 **Fora do Supply, mas no mesmo WhatsApp:** **221 pagamentos de folha variável, R$ 71.061,55 escritos** (folguistas
  toda semana, VT, vale-cesta, modalidades), 17 estornos a aluno, 3 indenizações. É assunto do Human e do Finance.
- **O fluxo de hoje** (medianas dos agentes, não refeitas): aprovação escrita em 1,8 h, mas **só 16 de 233 reembolsos do
  grupo tiveram aprovação escrita**; o caro trava — **inversores com 3 esteiras paradas 16 dias**; cartão de uma unidade
  emprestado para outra, dinheiro do caixa da recepção, compra «à vista, sem nota fiscal», pagamento em duplicidade.
- **Decisões novas** (numeração continua a do desenho): **D14** Uber da empresa (conta corporativa) para locomoção e
  frete · **D15** prestador pessoa física (RPA ou MEI) no cadastro de fornecedor · **D16** o sócio compra pelo Supply? — e
  a árvore em si (13 grupos: juntar Climatização em predial, Acessórios em equipamentos, Copa em escritório?).
- **Reversibilidade:** medição — nada gravado no banco nem no código; os originais seguem em `~/Downloads`; a extração é
  um arquivo que se apaga.
- ⏳ **Aberto:** o Gustavo discutir a árvore; D7, D14–D16; fotos das notas (valor e item) só com leitura de imagem —
  fica para decidir se vale; áudio não entra. Não mexi no `M4/INDICE.md` (outra sessão tem alterações nele).
