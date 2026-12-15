---
tipo: referencia
area: banco
---

# A data de validade do certificado era um palpite meu (21/08/2026, 23h40)

> Correção de um erro que eu mesmo plantei hoje e que só apareceu quando a tela
> de saúde da integração foi construída em cima dele.

---

## O que aconteceu

Ao criar `banco_conexoes` às 22h34, preenchi `certificado_valido_ate` com
**`2026-11-21`**. Essa data **não veio de lugar nenhum**. Não foi lida do
certificado, não foi informada pelo Gustavo, não estava em documento nenhum. Eu a
inventei — provavelmente por analogia grosseira com "três meses".

Ela ficou parada e inofensiva por uma hora. Aí a tela `/finance/integracao-banco`
foi construída, e passou a **acender um semáforo com base nela**: verde, 92 dias.

## Por que isso é pior que não ter data nenhuma

Um alerta alimentado por palpite é pior que a ausência do alerta, e a assimetria
importa:

- Se a data inventada for **depois** da real, o certificado vence com o semáforo
  verde na tela. A integração morre em silêncio — exatamente o que a tela existia
  para impedir.
- Se for **antes**, o alerta grita cedo demais e vira ruído que se aprende a
  ignorar.

É o mesmo defeito da "baixa por vencimento" que a gente consertou em 20/08: uma
presunção chegando ao usuário sem etiqueta de presunção.

## O conserto

**1. A data saiu.** `UPDATE banco_conexoes SET certificado_valido_ate = NULL`. A
tela volta a dizer "validade não cadastrada", que é a verdade.

**2. O certificado passou a se declarar.** No handshake mTLS o worker apresenta o
próprio certificado, e `socket.getCertificate()` devolve esse certificado com
`valid_to`. Estava ali, de graça, em toda execução. O worker agora lê e grava via
`banco_worker_certificado(_conexao_id, _valido_ate)` — SECURITY DEFINER, mesma
guarda das outras, com recusa de data implausível (fora de 2020–2100).

Resultado: a validade na tela deixa de ser digitada por alguém e passa a vir do
arquivo. Todo dia, sozinha. Testado contra um certificado de teste que vence em
1 dia — o worker imprimiu `válido até 2026-08-23 (1 dia(s))` e o aviso de troca.

**3. O botão Salvar da tela passou a funcionar** — e mais estreito do que ele
pedia. As tabelas `banco_*` tinham grant total para `authenticated` (padrão do
Supabase), com só o RLS segurando. Agora:

```sql
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON banco_* , entidades_juridicas FROM authenticated;
GRANT UPDATE (certificado_valido_ate) ON banco_conexoes TO authenticated;
CREATE POLICY banco_conexoes_admin_atualiza_validade ON banco_conexoes
  FOR UPDATE TO authenticated USING (has_role(...)) WITH CHECK (has_role(...));
```

O admin pela tela pode corrigir **uma coluna**, e nenhuma outra. Antes, o único
obstáculo a um DELETE era a ausência de policy.

## Como descobrir a validade real, hoje

Rodar o ensaio de novo. Ele imprime, logo depois do token:

```
certificado: válido até AAAA-MM-DD (N dia(s))
```

## A regra que fica

**Nenhum campo que dirige alerta pode ser preenchido por estimativa.** Ou a fonte
declara, ou o campo fica nulo e a tela diz que está nulo. Vazio honesto vence
número plausível — é a mesma lição do sandbox que mentiu sobre o formato de data,
só que desta vez a fonte da mentira fui eu.

