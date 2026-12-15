---
tipo: referencia
area: legal
---

# Um leitor para todo o M4 Legal — como o gabarito deixa de ser prompt e vira dado

**01/09/2026.** Escrito a pedido do Gustavo, depois de medir como o leitor conversa com o banco hoje.
O módulo vai ler **locação, IPTU, franquia (COF + contrato), trabalhista e prestadores de serviço**
com o **mesmo** leitor. Este documento diz como, e o que precisa mudar antes.

---

## 1. Como está hoje, medido

`legal_worker_extrair_pegar()` — a função que o leitor chama para pegar a próxima cadeia:

```sql
RETURNS TABLE(contrato_id uuid, identificador text, documentos integer, paginas integer)
```

🔴 **Não devolve `perfil`, nem `tipo`, nem nada da categoria.** O leitor não sabe o que está lendo.

E a função que grava:

```sql
legal_worker_campo(_contrato_id uuid, _campo text, _valor_texto text, _valor_num numeric,
                   _valor_data date, _documento_id uuid, _pagina integer, _trecho text,
                   _confianca text, _observacao text, _nao_encontrado boolean, _modelo text)
```

⭐ **`_campo` é texto livre.** O banco não impõe gabarito nenhum: **os 8 campos da locação existem
só dentro do prompt do leitor, na Fly.** Não há gabarito no Lovable nem no Postgres.

**Consequência prática:** subir uma Notificação de IPTU hoje guarda o documento e lê o texto (o OCR
é genérico e funciona), mas depois roda o gabarito de locação em cima de um carnê e devolve **8
«não encontrado»** — que viram 8 pendências. O «13 de 23» da árvore viraria **13 de 31**.

---

## 2. Por que o gabarito não pode continuar dentro do prompt

Com cinco categorias, o prompt do leitor vira cinco blocos e **cada categoria nova é um deploy do
worker**. Mas o custo maior é outro:

🔴 **O app não enxerga o gabarito.** A ficha do contrato desenha **o que veio**, não **o que deveria
ter vindo**. Um campo que o leitor não devolveu não aparece como ausência — aparece como nada.

⚠️ **E isso já é um defeito hoje, não uma preocupação futura:** o denominador do «13 de 23» é a
contagem do que o leitor produziu. **Se ele produzir menos, o denominador encolhe e ninguém
percebe.** É o mesmo erro que o módulo caça em toda tela — «não sei» virando «não há» — só que
dentro da própria contagem.

---

## 3. A resposta: o gabarito vira dado

É a mesma jogada que o projeto já fez três vezes — o `registry.ts` por módulo, a `PERFIL_FICHA` por
categoria, os mapas de montagem do `AppShell`.

```sql
create table public.legal_gabaritos (
  perfil          text not null,      -- locacao | franquia | iptu | trabalhista | prestador
  campo           text not null,      -- aluguel_mensal | total_a_pagar | royalties_percentual…
  ordem           int  not null,
  rotulo          text not null,      -- «Aluguel mensal»
  tipo            text not null,      -- texto | numero | data | percentual | moeda
  obrigatorio     boolean not null,   -- false = `nao_encontrado` é resposta legítima
  o_que_procurar  text not null,      -- a instrução ao leitor, em português
  ativo           boolean not null default true,
  primary key (perfil, campo)
);
```

O leitor recebe o `perfil`, pede o gabarito daquela categoria e **monta o próprio prompt a partir
dele**. ⭐ **O prompt do leitor passa a ser um só, para sempre. O que muda é o dado.**

**O que isso compra, e nenhuma das outras formas compra:**
- **Categoria nova = linhas inseridas.** Sem deploy do worker.
- ⭐ **A tela passa a saber o que deveria vir** — e campo previsto que não veio vira ausência
  visível.
- ⭐ **O denominador passa a ser o tamanho do gabarito**, não a contagem do que o leitor produziu.
- **O gabarito vira versionável e auditável:** quem mudou o que o leitor procura, e quando.

⚠️ **As três travas do leitor (regra D4) não mudam:** todo campo carrega citação; sem citação não
grava; `nao_encontrado` é resposta legítima. Elas já estão no `legal_conferir_campo` e valem para
todas as categorias.

---

## 4. ⭐ Três camadas, e confundi-las é o erro fácil

| camada | o que é | onde mora | exemplo |
|---|---|---|---|
| **ficha da categoria** | como a categoria se **comporta** | `PERFIL_FICHA` — já existe | usa posição? usa tipo? quais papéis? **como datar o documento**? tem faixas? |
| **gabarito** | **quais campos** procurar | `legal_gabaritos` — novo | `total_a_pagar`, `royalties_percentual` |
| **conciliação** | com **o que** cada campo bate | `comparacao.ts` — existe, só locação | `aluguel_mensal` × `extras.monthly_value` |

⭐ **A prova de que ficha e gabarito são coisas diferentes veio medida hoje: a data do documento.**

- **Locação:** o fecho, `São Paulo, 05 de maio de 2025`, página 3 — lido com citação pelo Degrau 0.
- **IPTU:** a Notificação **não tem fecho nem assinatura**. O que data é o **exercício**, e o fato
  gerador é sempre **01/01** dele. A data de emissão é a da 2ª via — a de Taipas foi emitida meses
  depois do lançamento.

**Isso não é um campo, é uma regra de leitura.** Se fosse campo, o leitor procuraria um fecho que
não existe e devolveria `nao_encontrado` para sempre.

Outro exemplo: **faixas de escalonamento só existem na locação.** IPTU não tem degrau. A ficha diz
se a categoria tem; o gabarito não tem como dizer.

---

## 5. ⚠️ COF e Contrato de Franquia são dois documentos, não um

O Gustavo escreveu «COF (contrato de franquia)». **Não são a mesma coisa**, e a diferença tem
consequência jurídica: pela **Lei 13.966/2019**, a **Circular de Oferta de Franquia** tem de ser
entregue ao franqueado **com no mínimo 10 dias de antecedência** da assinatura do contrato ou de
qualquer pagamento. Descumprir permite **anular o contrato e reaver o que foi pago**.

⭐ **Isso encaixa na cadeia que já existe** — COF e Contrato são dois papéis da mesma cadeia, como
contrato e aditivo.

⭐ **E vira uma conferência que o módulo passa a saber fazer sozinho:** com a data da COF e a data do
contrato lidas e citadas, o M4 Legal consegue dizer **se o prazo de 10 dias foi cumprido**. É a
primeira conferência do módulo que não compara com o Finance — compara o documento com a lei.

⚠️ **Não conferi o texto literal do art. 2º da lei**, só o prazo de 10 dias e a consequência. A
lista completa de informações obrigatórias da COF fica para quando o documento chegar.

---

## 6. As categorias, e o que já se sabe de cada uma

| categoria | gabarito | estado |
|---|---|---|
| **locação** | 8 campos | ⭐ **no ar e conferido** — `Gabarito_ACADEMIA_8_Campos_2026-08-26` |
| **IPTU** | 5 de conciliação + 5 de identidade | ⭐ **medido em 4 documentos reais** — `Gabarito_IPTU_2026-09-01` |
| **franquia** | 7 + 6 propostos | ⚠️ **proposta com 5 perguntas em aberto** — `Gabarito_FRANQUIA_Proposta_2026-09-01`. E agora sabe-se que são **dois papéis**: COF e Contrato |
| **trabalhista** | — | ⏳ nada. Sem documento, sem gabarito |
| **prestador de serviço** | — | ⏳ nada |

⚠️ **Nenhum gabarito se escreve sem documento na mão.** O da locação saiu de 23 páginas de OCR; o do
IPTU, de quatro notificações; o da franquia continua proposta **porque o contrato não chegou**.

---

## 7. A ordem, e por que ela é essa

1. **`legal_worker_extrair_pegar()` passa a devolver `perfil` e `tipo`.** Uma linha no
   `RETURNS TABLE`, uma no `select`, uma migration. 🔴 **Sem isso nada ramifica**, nem que o leitor
   queira.
2. **`legal_gabaritos` nasce, e o gabarito da LOCAÇÃO migra para lá sem mudar um campo.** ⭐ **É o
   passo que reduz risco:** prova que a mesa nova sustenta a mesa velha, com os dois contratos que
   já estão conferidos servindo de teste.
3. **O gabarito do IPTU entra como linhas** — já está medido e escrito.
4. **O prompt do leitor, na Fly, passa a montar a partir do gabarito** em vez de trazer os campos
   dentro de si.
5. **Franquia, trabalhista e prestador entram como linhas**, quando os documentos chegarem.

⚠️ **Só o passo 4 é fora do Lovable.** Os passos 1, 2, 3 e 5 são migration e dado — eu escrevo os
prompts do mesmo jeito que escrevi os outros.

---

## 8. ⏳ O que fica em aberto

- ⚠️ **Onde mora o worker da Fly eu não sei** — nunca vi esse repositório. Sem isso o passo 4 não
  sai.
- ⚠️ **A conciliação continua com `if (campo === …)` no `comparacao.ts`**, e só para locação. Mover
  isso para dado é uma quarta camada, e **não deve ser misturada com o gabarito** — uma coisa é
  «quais campos procurar», outra é «com o que eles batem».
- ⚠️ **O `conferiveis` passar a sair do gabarito muda o denominador de «13 de 23»** para as duas
  cadeias que já existem. É correção, não regressão — mas o número na tela vai mudar, e é melhor
  saber antes.
- ⏳ **Trabalhista e prestador de serviço não têm nem documento nem categoria.** Abrir categoria
  antes do documento repetiria o defeito da «Franquia»: pasta anunciada que ninguém consegue
  preencher.

---

## 9. Fontes

- [Guia prático da Circular de Oferta de Franquia — Lei 13.966/2019](https://caputoduarte.com.br/guia-pratico-circular-de-oferta-de-franquia-cof-requisitos-e-informacoes-obrigatorias/)
- [Lei de Franquias 13.966/2019 — impactos](https://www.garrastazu.adv.br/lei-de-franquias-lei-n-139662019-como-ela-impacta-franqueadores-e-franqueados-)

