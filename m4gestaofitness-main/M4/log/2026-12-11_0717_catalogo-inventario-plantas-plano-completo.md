---
data: 2026-12-11 07:17 UTC
titulo: Catálogo M4 + inventário + plantas — o plano inteiro aprovado para construir, com as decisões de 10–11/12 num lugar só
estado: EM ANDAMENTO — ramo configuracoes-nova; 0235 aplicada no banco (formas da planta + care_machines.area_id); nada no main
resumo: Gustavo aprovou construir TUDO (catálogo, marcas, inventário por peça e por quantidade, plantas, cruzamentos) com o banco primeiro e as telas mínimas depois; propósito: tudo vira campo para os dados da M4 e das unidades cruzarem
area: banco
tipo: registro
---

#### O porquê (palavras dele, 11/12)
- «o intuito disso era vincular mais com o m4 e tudo sempre virar campo para ir para o banco de dados da m4 e das unidades da m4 para os dados sempre cruzarem gerarem informações e com essas informações e quantidade de dados novos braços/módulos/parâmetros/sistemas da própria m4».
- Origem (10/12 20:32): tirar as máquinas do banco do Zelo e do Pátio e ter **um banco único da M4**; cadastro único de **marcas com categoria**; a unidade cria uma **«filial»** de cada máquina com link e QR próprios — ficha principal da M4 + ficha individual por unidade. 21:18: separar «o que é uma máquina» (modelo) das máquinas individuais, para encaixar a taxonomia depois.
- «pode fazer tudo … depois ajeitamos as telas» (11/12): banco inteiro primeiro, telas mínimas funcionais por último.

#### Estrutura decidida (10–11/12, conferida no transcrito)
- **Inventário da unidade** `/<empresa>/<unidade>/inventario`:
  - `/equipamentos` (por peça, número + QR): `/treino` (`/musculacao` › maquinas · bancos · racks · armazenamento [por peça] · peso-livre · acessorios [por quantidade]; `/cardio`; lutas · funcional · pilates num lugar só, por quantidade), `/climatizacao` (BTUs, PMOC), `/informatica`, `/controle-de-acesso`, `/som-e-imagem`, `/apoio` (bebedouro, gerador, lavadora de piso).
  - `/predial` (parte da construção + extintor + espelho fixo; «infraestrutura» virou «predial»), `/moveis` e `/utensilios` (por quantidade).
- **Regras:** por peça × por quantidade é da CATEGORIA; conjugada responde pelas duas categorias (a principal dá endereço, número e QR); multiestação = 1 QR; consumo e compras = Insumo; `/conferencias` por enquanto não (histórico dentro de cada ficha); peça sempre aponta para o catálogo (item fora do catálogo é cadastrado lá antes).
- **Catálogo M4** `/catalogo/...`, mesma árvore; item identificado por número interno (opção B). **Marcas:** cadastro único com várias categorias (fabricante, franqueadora, banco, agregador, sistema, fornecedor); marca = quem fabrica, fornecedor = de quem a unidade comprou (fica na ficha da unidade).
- **Telas:** admin — Catálogo no cartão da M4 (Configurações); Inventário dentro da ficha da unidade (entre Imóveis e Franquia). Gerente — cartão da unidade dele. Técnico — só A unidade + Inventário (só Equipamentos). Professor não vê inventário. 4 grupos separados.
- **Plantas:** formas desenhadas na planta 2D do Zelo, ligadas às áreas do imóvel; a área de cada peça sai da posição dela (0235). 3D = .glb por andar.

#### Decisões novas de 11/12 (respostas dele)
- **Ficha principal do catálogo = formato B «Crachá»** — mas SEM QR. Ele: «não entendi porque o nosso catálogo da m4 vai ter qr code nos itens». ⚠️ Erro meu: o mockup `tela-teste-maquinas` pôs QR no crachá do item do catálogo. O catálogo é o MODELO e não tem QR; o QR é só da PEÇA física da unidade (etiqueta colada na máquina → abre a ficha da peça → chamado do Zelo, histórico).
- **Horário:** o gerente edita o horário da unidade, mas só passa a valer quando o diretor aprova (versão pendente → aprovada; tabela `m4_unidade_horario_versoes`, 0197).
- **Agregadores:** os valores aparecem para o gerente. Campo novo por unidade × agregador: **«Primeira visita grátis» ligado/desligado**, gravado no banco.
- **M4 não é unidade** (ele, 10/12 14:58: «não quero o tratamento de unidade para m4, porque a m4 é empresa e não unidade de academia»). Conferido: já estruturado — 0205/0206 (ficha em `m4_empresas`, id `m4`), está no preview; a linha «Sede» em `m4_unidades` ficou guardada e fora da tela. ⚠️ Erro meu (11/12): propus criar «M4 · Sede» como unidade para ter inventário — contradiz a decisão. **O inventário da M4 fica pendurado na EMPRESA**, não numa unidade: dono do inventário = empresa OU unidade.
- **Barras fixas de uretano da Buckler:** já resolvido em 10/12 (0219: barras para anilha/barras fixas → peso livre; PDF «Classificação dos equipamentos» p. 10). ⚠️ Erro meu: perguntei de novo algo já gravado.

#### Plano de construção (ordem)
1. Catálogo: número interno, variações (pesos), campos por tipo; marcas × categorias num cadastro único (juntar `care_brands` e `m4_marcas` sem apagar).
2. Inventário por peça: `care_machines` ganha dono (empresa/unidade M4), número na unidade, área (feito, 0235), fornecedor, nº de série, compra (data, nota, valor), situação; endereço novo do QR.
3. Inventário por quantidade: tabela de conjuntos (item do catálogo, dono, área, quantidade por variação, fornecedor) + contagens; contagem que não bate = apontamento (sem baixa).
4. Plantas: telas de desenho (lib + server fns + 0235 prontos, 11 testes).
5. Horário com aprovação do diretor; agregador «primeira visita grátis».
6. Cruzamentos: Zelo → peça + área; áreas × modelo (apontamento); compra → patrimônio (Contas/Acordo).
7. Telas mínimas: Catálogo, Inventário na ficha da unidade, Plantas, visões gerente/técnico.
- **Reversibilidade:** tudo aditivo (colunas/tabelas novas, nada apagado); push só no `preview`; main só com «pode publicar». Não cadastrar peça/quantidade/valor de unidade sem pedido dele.

#### Erros meus desta rodada (resumo)
- QR no crachá do catálogo; propor unidade «Sede» para a M4; perguntar de novo as barras Buckler; antes disso, responder sobre o catálogo sem conferir o combinado («acho que sua memória compactou»).
- **Lição:** após compactação, ler o transcrito (`~/.claude/projects/…/1a000931….jsonl`) antes de propor — ele tem 489 mensagens dele e é a fonte, não o resumo.
