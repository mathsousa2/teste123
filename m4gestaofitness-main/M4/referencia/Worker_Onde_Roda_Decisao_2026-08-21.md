---
tipo: referencia
area: banco
---

# Onde o worker vai morar — decisão revisada (21/08/2026)

> O Gustavo pediu: *"revise bem onde ele vai morar pra depois nao termos que ficar
> mudando toda hora."* Esta é a revisão. Ela **corrige duas coisas** que eu tinha
> dito antes.

---

## 1. Primeiro: o custo não decide nada

Eu abri a conversa anterior por preço — US$ 2 contra € 4. Foi enquadramento ruim.
A diferença é **€ 24 por ano** numa operação com R$ 8 milhões de compromisso
mapeado. Preço aqui é ruído.

O que decide é: **quem mantém**, **como se troca o certificado**, e **como você
descobre que quebrou**.

---

## 2. Duas opções eliminadas por motivo técnico, não por gosto

### Supabase Edge Function — ELIMINADA

Era a opção mais bonita: zero plataforma nova, tudo já mora lá. **Não funciona.**
`Deno.createHttpClient` — a única forma de fazer mTLS em Deno — é API *unstable*, e
o runtime hospedado do Supabase não habilita unstable. Tem um desenvolvedor
brasileiro no fórum do Supabase perguntando exatamente isto (*"calling a api of a
bank... digital certificate TLS... it doesn't work"*) e a thread está sem resposta.

**E há um segundo motivo, independente, que sozinho já bastaria:** aquele projeto é
reescrito por um agente de IA sob demanda. Você já proibiu o "Try to fix all"
justamente porque ele reescreve RLS sem supervisão. **O worker do banco não pode
morar dentro da coisa que se reescreve.** Separação de raio de estrago.

### GitHub Actions — ELIMINADA

Grátis, e mesmo assim errada. Dois motivos:

1. **O GitHub desliga workflow agendado depois de 60 dias sem atividade no
   repositório.** Existem projetos inteiros no GitHub só para driblar isso. Um
   worker que precisa de commit a cada dois meses para continuar existindo é o
   oposto de "não mexer nunca mais".
2. Segredo de banco não mora junto com código.

---

## 3. Correção sobre a Fly: o `--schedule` dela não serve

Eu te recomendei "máquina agendada da Fly". **A própria Fly desaconselha** para
qualquer coisa que importe: a documentação diz que o `--schedule` dá só "interval
buckets", "sem controle fino", adequado para *"limpeza não-crítica ou qualquer
coisa onde 'mais ou menos uma vez por dia' baste"*. E há relato no fórum de máquina
agendada que simplesmente não dispara.

**Correção:** máquina **sempre ligada**, com o agendador dentro do container. Custa
US$ 2,02/mês em vez de centavos, e em troca o horário é exato e não depende do
agendador de ninguém.

*(Nota: o desenho já tolera execução perdida — a janela de 7 dias é sobreposta de
propósito, e o `hash_dedupe` torna repetir inofensivo. Um dia perdido não custa
nada. O que custa é parar de disparar e ninguém ver.)*

---

## 4. A escolha real: Fly sempre ligada × Hetzner

| | **Fly, máquina sempre ligada** | **Hetzner CX22** |
|---|---|---|
| custo | US$ 2,02/mês | € 4,35/mês |
| SO para manter | **nenhum** | sim, para sempre |
| superfície exposta | container, **sem SSH, sem porta aberta** | VM com `sshd` |
| horário exato | sim (cron no container) | sim (systemd timer) |
| trocar certificado | `fly secrets set` | scp + restart |
| ver o log | `fly logs` | entrar no servidor |
| IP de saída fixo | não (dedicado custa à parte) | **sim, incluso** |
| risco de plataforma | empresa menor, já mexeu em planos | estável há décadas |

**O argumento que decide:** daqui a três anos, a Hetzner é uma Ubuntu sem
atualização de segurança há três anos, com `sshd` aberto na internet, guardando um
certificado de banco. A Fly é um container com Node e um script, sem porta aberta e
sem SSH. **As duas ficam desatualizadas; só uma tem porta.**

**Contra-argumento honesto:** a Hetzner dá IP de saída fixo, e se um dia o Santander
exigir allowlist de IP, ela já estaria pronta. Hoje não exige — a sonda funcionou do
IP residencial do Gustavo, sem cadastro. Na Fly isso se resolve comprando IPv4
dedicado.

---

## 5. Recomendação

**Fly.io, uma máquina sempre ligada, agendador dentro do container, ~US$ 2/mês.**

E a razão de fundo para isso não ser uma decisão pesada: **o worker foi escrito
para não saber onde roda.** Ele lê tudo de variável de ambiente, não tem porta, não
tem estado em disco. Trocar de casa é reescrever cinco segredos e subir a mesma
imagem. **A decisão é barata de reverter — que é a única garantia real de "não
mudar toda hora".**

---

## 6. O que de fato determina se vamos mexer nisso de novo

Não é o host. É **ninguém perceber quando quebrar**.

Dois eventos vão acontecer, com certeza:

1. **O certificado A1 vence em 12 meses.** Todo ano, para sempre.
2. Uma execução vai falhar por rede, token, ou mudança do banco.

Hoje os dois só aparecem no log da máquina, que ninguém lê. O
`banco_sync_execucoes` grava, e o `banco_conexoes.certificado_valido_ate` existe —
mas nenhuma tela mostra.

**Pendência que vale mais que a escolha do host:** um bloco em M4 Finance com
*última sincronização bem-sucedida*, *status da última execução* e *validade do
certificado*, com aviso a 30 dias do vencimento. Sem isso, a integração morre em
silêncio e a gente só descobre quando o extrato do mês não fechar.

