---
data: 2026-09-04T15:36:00Z
titulo: O tutorial do Caldeira é de maio, e o método dele envelheceu — mas ele levanta uma pergunta que faltava
estado: LIDO E COMPARADO — nada mudado, uma decisão nova para o Gustavo
---

- **O que é:** *«SAIA DA LOVABLE CLOUD — TUTORIAL SUPABASE COMPLETO»*, canal **CALDERA**,
  **13:27**, 9,6 mil visualizações, publicado **há 4 meses (≈ maio de 2026)**.
  ⚠️ **Não assisti — não processo vídeo.** Li a **transcrição inteira**, 329 segmentos,
  14.309 caracteres, extraída da própria página depois que o Gustavo abriu o painel.
  🔴 **Quatro tentativas minhas de pegar a legenda sozinho falharam** — o YouTube devolve
  `200` com **zero bytes** na faixa de legendas, nos quatro formatos. **Foi ele quem abriu o
  painel; sem isso eu não teria.**

#### O método do vídeo, em oito passos

1. Conectar o projeto do Lovable ao **GitHub** — o código fonte sai primeiro.
2. Criar conta e um **projeto vazio** no Supabase.
3. **Antes de desconectar**, salvar os dados: **exportar tabela por tabela em CSV**, e baixar
   as imagens do Storage à mão.
4. Mandar um **prompt ao próprio Lovable** pedindo o **script SQL** que recria a estrutura —
   opcionalmente **com os dados embutidos no script**.
5. **Desconectar** o Lovable Cloud em *Advanced settings*.
6. Rodar o script no **SQL editor** do Supabase; reimportar os CSV e resubir os arquivos.
7. Na aba **Database**, clicar no link para **conectar um projeto do Supabase** — autorizar,
   escolher organização e projeto.
8. Hospedar o front na **Hostinger** — parceria paga do canal, com cupom.

#### ⭐ O que ele confirma, e confirmação de fonte independente vale

- **A ordem: salvar antes de desconectar.** Ele é explícito de que desconectar *«vai eliminar
  toda essa estrutura de banco de dados e perder todas essas informações»*. **É exatamente o
  aviso do diálogo do Lovable sobre o export morrer junto com o Cloud.** Duas fontes, mesma
  conclusão.
- **O «conectar meu Supabase» aparece DEPOIS de desconectar.** Ele faz nessa ordem, sem
  hesitar. ⭐ **Isso é o terceiro apoio à mesma leitura** — o guia do bworlds, a minha medição
  de ontem (com o Cloud ativo **não existe** esse link na tela) e agora o vídeo.
  ⚠️ **Continua não sendo prova de que é impossível antes** — é prova de que ninguém faz
  antes. **A pergunta ao suporte continua valendo.**
- **Os arquivos do Storage saem e voltam à mão.** Igual ao que medimos.

#### 🔴 O que envelheceu, e envelheceu inteiro

- **O vídeo é de maio; o botão oficial de export nasceu em 03/07/2026.** Os passos **3 e 4** —
  CSV tabela por tabela, ou pedir ao Lovable um script SQL com os dados dentro — **são
  exatamente o trabalho manual que o botão substituiu.**
- **Para o M4 isso não é detalhe de conveniência, é outra ordem de grandeza:** **82 tabelas**
  e **111.667 linhas**. O próprio Caldeira responde a essa objeção no vídeo com *«paciência,
  essa é a sua realidade»*. ⭐ **A nossa realidade é um arquivo de 9,8 MB gerado em 3 minutos.**
- 🔴 **O buraco grave do método dele: o script que o Lovable gera não traz o schema `auth`.**
  Sem `auth.users` não vêm os **16 usuários**, nem os **`id`** deles, nem os **12 hashes
  bcrypt**. **Todo `user_roles`, `user_units`, `legal_user_roles`, `conferido_por` e
  `devolvido_por` aponta para esses `id`.** No método do vídeo isso quebra e ninguém avisa.
  **No dump oficial vem tudo, medido ontem.**
- 🔴 **E não traz também:** as **159 policies**, as **135 funções**, os **33 triggers**, os
  **9 enums**, as **295 constraints**, os **212 índices**, o `storage.objects`, o `vault`, o
  `cron`. **Um prompt pode pedir; acertar os seis de uma vez é outra coisa.** O `pg_dump` traz
  por construção, não por sorte.
- ⚠️ **Ele mesmo levanta um risco de privacidade e passa reto:** pedir ao Lovable para embutir
  os dados no script *«vai expor todos esses dados»*. **Para o M4 — financeiro, contratos,
  documentos — isso não é aceitável.**
- ⚠️ **Vocabulário desatualizado:** ele diz **«desconectar»**. A tela hoje diz
  **`Remove Lovable Cloud` — «Permanently remove this project's Cloud instance»**, com dois
  *checkboxes* e o nome do projeto digitado. **A palavra dele soa reversível; o botão não é.**
- **Nada sobre:** OAuth do Google (**6 usuários do M4**), os **6 segredos do Vault**, as edge
  functions, o papel **`worker_banco`** e os `GRANT EXECUTE` dele. **Tudo isso o M4 tem, e
  tudo isso quebra calado.**

#### ⭐ O que ele acrescenta, e isso é o que valeu o vídeo

- **O GitHub como passo um.** ⭐ **Faz sentido e é o único passo que não depende de mais nada:
  depois de sair do Cloud, o código é a única coisa que continua sendo dele por inteiro.**
  ⏳ **A conferir:** se a sincronia Lovable↔GitHub do M4 está viva e em dia — o clone em
  `~/Downloads/m4-repo` está **atrasado** (as migrations 0024–0027 estão no banco e não nele).
- 🔴 **A pergunta que faltava, e ela é uma decisão do Gustavo:** o vídeo trata **sair do Cloud**
  e **hospedar fora do Lovable** como um movimento só. **O nosso plano até agora troca só o
  banco e mantém o app no build do Lovable.** São duas coisas separáveis, e ninguém tinha
  colocado a segunda na mesa. ⚠️ **A Hostinger é patrocínio do canal e não deve pesar na
  decisão — mas a pergunta é legítima e continua aberta.**

#### Veredito

- ⭐ **O vídeo não muda nada do que já está feito, e não há nada nele para copiar.** O caminho
  que ele ensina é mais trabalhoso, mais frágil e perde os usuários.
- ⭐ **O valor dele foi outro:** confirmou a ordem do corte por fonte independente, e abriu a
  pergunta da hospedagem.

#### Pendências acrescentadas

- ⏳ **Decidir:** trocar só o banco, ou sair também da hospedagem do Lovable?
- ⏳ **Conferir a sincronia com o GitHub** e atualizar o clone local (0024–0027).
