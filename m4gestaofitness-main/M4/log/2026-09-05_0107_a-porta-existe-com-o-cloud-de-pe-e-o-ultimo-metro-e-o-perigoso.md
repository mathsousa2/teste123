---
data: 2026-09-05T01:07:00Z
titulo: A porta existe com o Cloud de pé — e o último metro é o perigoso
estado: PERGUNTA ① RESPONDIDA · produção intacta · UMA tela agora está armada
---

- ⭐⭐ **Dá para ligar um Supabase externo a um projeto que está rodando no Lovable Cloud.**
  A organização do Gustavo vinculou ao workspace **com o Cloud ativo**, o conector passou de
  *Not enabled* para **Enabled**, e a mensagem foi: *"Your Supabase organization has been
  linked to your workspace. **Select a project to finish the setup.**"*
- ⭐ **Quatro fontes diziam o contrário, e as quatro erraram nesta etapa:** o guia do bworlds,
  o tutorial do Caldeira, o **agente do próprio Lovable** (que respondeu hoje *"I don't have a
  verified answer"*), e **a minha medição de 04/09**.

#### 🔴 O meu erro, e ele é de precisão de linguagem

- Em 04/09 eu escrevi, e repeti no runbook e em dois logs: *«com o Cloud ativo **não existe**
  esse link na tela»*. **Eu tinha olhado só o `Cloud → Overview` e o `Advanced settings`.**
- **O botão está em `Mais → Conectores → Todos os conectores → Supabase`**, com o rótulo
  *"Connect an external Supabase project"*. **Outro lugar da tela inteiramente.**
- 🔴 **O certo era escrever «não achei», e eu escrevi «não existe».** A diferença entre as duas
  frases é a diferença entre uma pendência e uma conclusão errada — e essa conclusão errada
  virou a pergunta que travou a data do corte por dois dias.

#### O que a tela é de verdade

| elemento | o que faz |
|---|---|
| **"Connect Supabase"** (Organizations) | ✅ **Vincula a conta Supabase ao workspace.** Feito. Não toca em backend de projeto nenhum |
| **"Usar Supabase"** (Overview) | 🔴 **Não é assistente — é atalho que manda um prompt ao agente.** Escreveu *"Ative Supabase para este projeto."* e o agente respondeu *"O backend deste projeto já está ativo via Lovable Cloud — não é preciso criar conta no Supabase nem conectar um projeto externo"* |
| **"Manage Connected Organizations"** | ⏳ **Não clicado.** É por aqui que deve sair a seleção do projeto |
| aviso sobre remover o Cloud | **nenhum, em nenhuma das telas** |

- ⭐ **Descoberta de mecanismo:** **não existe fluxo de UI para trocar o backend — quem faz é o
  agente.** E com o Cloud ligado, o agente recusa dizendo *«não é preciso»*.
  ⚠️ **Recusa não é impossibilidade** — é o mesmo agente que hoje de manhã não sabia do botão
  de export do próprio produto.

#### 🔴 A tela está armada, e isso é o mais importante deste registro

- **O próximo clique é «selecionar um projeto», e é ele que aponta o backend.**
- 🔴 **O único projeto Supabase que existe hoje na conta é o de ENSAIO:** `us-east-1`, plano
  **gratuito**, com dados congelados em **03/09 19:38**. **Selecionar ele agora colocaria o M4
  de produção em cima de uma cópia velha, na região errada, sem backup pago.**
- ⭐ **Produção conferida logo depois, e está intacta:** 82 tabelas, 129 objetos no Storage,
  `legal_campos` em 38 linhas, e o mesmo endereço IPv6 de sempre
  (`2600:1f14:131e:fd02:…:a84a`). **Nada mudou no M4.**

#### O que ainda não se sabe — e agora é só um metro

- ⏳ **O passo «selecionar o projeto» convive com o Cloud, ou é ele que dispara a remoção?**
- ⭐ **E agora a sugestão do agente do Lovable virou a certa, para ESTE passo:** criar um
  **projeto Lovable descartável** com Cloud, apontar ele para o projeto de ensaio, e observar
  se o Cloud cai ou convive. **Custa crédito e não arrisca nada.**
- 🔴 **Em produção não se experimenta o último metro.**

#### A ordem que ficou clara

1. Criar o projeto **definitivo** — **`sa-east-1`, pago**.
2. **Export novo no dia** — o de 03/09 já tem dois dias e a produção andou (o IPTU, dois PDFs,
   `legal_campos` de 16 para 38).
3. Restaurar e conferir nele, pelo roteiro que o ensaio validou.
4. **Só então** selecionar o projeto no conector, com janela combinada e as 16 pessoas avisadas.

#### Pendências

- ⏳ **O teste do último metro** — projeto descartável.
- ⏳ **As perguntas ② a ⑥ ao suporte.** A ① está respondida pela tela; vale confirmar a ② (se o
  `Remove` tem alguma janela de arrependimento).
- ⏳ **Projeto definitivo** em São Paulo.
- ⏳ **Os 6 segredos do Vault** e **subir os 128 arquivos**, no dia.
- 🔴 **O projeto de ensaio segue com cópia completa de tudo, inclusive os 16 hashes.** Vira
  definitivo ou é apagado — não fica esquecido.

