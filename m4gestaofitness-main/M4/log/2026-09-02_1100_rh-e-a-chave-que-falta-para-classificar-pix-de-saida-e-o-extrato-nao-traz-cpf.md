---
data: 2026-09-02T11:00:00Z
titulo: O modulo RH e a chave que falta para o maior bloco nao classificado — e o extrato nao traz CPF na saida
estado: ANOTACAO DE DESENHO + medicao; nenhum codigo
---

Gustavo pediu para anotar:

> *"quando abrirmos o módulo RH todos funcionários/prestadores de serviço estarão cadastrados,
> então isso entra na automatização / reconhecimento / e até conferência de pagamento no
> finance/DRE."*

**Anotado. E ele está mirando exatamente o maior buraco.**

#### ⭐ O tamanho do que o RH destrava — medido

RDP, agosto/2026, saídas por PIX (`PIX ENVIADO` + `PIX AGENDADO`):

| | |
|---|---|
| lançamentos | **154** |
| valor | **R$ 406.714,82** |
| **contrapartes distintas** | **68** |

⭐ **São 68 identificações, não 154 lançamentos.** E no mês seguinte são praticamente as mesmas 68.
**É o maior bloco não classificado do extrato, e o RH é a tabela que o resolve.**

#### 🔴 Mas o extrato NÃO traz CPF na saída — o casamento vai ser por nome

Medido nos 229 débitos da RDP em agosto:

- **`parece_cpf` = 0. `parece_cnpj` = 0.** Nenhum débito tem documento no `complemento`.
- `documento` preenchido em **27 dos 144** `PIX ENVIADO`.
- Nas **entradas** o documento vem (foi por `15664649000184` e `27059627000174` que achei o
  Wellhub e o TotalPass). **Na saída, não.**

E o nome vem **cortado em 25 caracteres**: o maior `complemento` de PIX de saída tem
**exatamente 25**, e **75 dos 154 estão no limite** ("THIAGO DOS SANTOS GONCALV",
"LEILA CRISTINA TAVARES DE").

> 🔴 **Consequência de desenho, e ela precisa entrar no RH desde o começo:**
> o casamento RH ↔ extrato é **por nome truncado, não por documento**.
> O cadastro tem que guardar (ou o sistema derivar) **o nome como o banco escreve**, e a primeira
> vez que um humano confirmar *"esse texto é essa pessoa"* isso tem que virar **apelido
> permanente** — é para isso que serve a coluna `confianca` de `banco_conciliacoes`.
> ⚠️ **E dois nomes que compartilhem os primeiros 25 caracteres colidem. Tem que dar erro, não
> escolher.**

#### ⭐ "Conferência de pagamento" é a parte mais valiosa, e é outra coisa

Classificar responde *"em que linha entra?"*. Conferir responde *"era para ser esse valor, para
essa pessoa, nessa data?"*. Três alertas, e o terceiro é o que ninguém enxerga hoje:

1. **pagou quem não está cadastrado**
2. **pagou valor diferente do combinado**
3. ⭐ **está cadastrado e não recebeu** — **esse não existe no extrato.** A ausência de pagamento
   não gera lançamento. **Só aparece se houver a lista de quem deveria receber.** Hoje é invisível
   por construção.

#### O cadastro do RH é catálogo versionado, igual à tabela de planos

Salário muda em junho. Se sobrescrever, **perde-se a capacidade de auditar maio** — exatamente o
motivo de `evo_plano_dump` gravar linha nova em vez de trocar. As mesmas três coisas: um lugar,
um jeito de encher, e a regra de guardar.

#### ⚠️ Permissão tem que ser respondida antes de ligar, não depois

Salário por pessoa é dado sensível. Ligar RH ao Finance cria uma tela onde **quem vê o DRE vê a
folha nominal**. O Gustavo já separou o extrato do sócio-investidor; essa pergunta é da mesma
família e precisa de resposta **antes** da ligação existir.

#### Fica aberto

- ⏳ Definir no RH o campo "nome como o banco escreve" (ou a tabela de apelidos confirmados).
- ⏳ Decidir quem enxerga a folha nominal dentro do Finance.
- ⏳ Versionamento do cadastro (salário/contrato com histórico), não sobrescrita.
- ⏳ As 68 contrapartes de PIX da RDP são a primeira carga de trabalho quando o RH existir.
