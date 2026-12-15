---
data: 2026-09-05 03:05 UTC
titulo: O teto de gasto é o único portão — e o M4 usa 1,6% da cota
estado: MEDIDO · retentativa falhou exatamente pela causa já registrada · decisão pendente
---

⚠️ **Complemento ao log das 02:55**, que registrava o script como «não executado»: o Gustavo rodou.
**Falhou com o mesmo HTTP 413**, como tinha de falhar — o script sobe o arquivo, não muda
configuração, e o `Global file size limit` continua em 50 MB. Nada de novo quebrou; só ficou provado
que **não há caminho técnico em volta**: enquanto o limite não subir, esse arquivo não entra.

## Os números que a decisão precisa

Medido em São Paulo agora:

| | M4 usa | Pro inclui | |
|---|---|---|---|
| banco | **133 MB** | 8 GB | **1,6%** |
| storage | **117 MB** (+86 MB que falta) | 100 GB | **0,2%** |

⭐ **É esse o tamanho da exposição.** O teto de gasto existe para barrar cobrança acima da cota do
plano; o M4 está em 1,6% da cota do banco e 0,2% da de storage. Desligar o teto não cria uma conta
— cria a **possibilidade** de conta se algo disparar. O risco é de acidente, não de uso normal.

## O caminho, se ele decidir

O botão está na própria tela: **Storage → Files → Settings**, no aviso
*«Reduced max upload file size limit due to spend cap»* → **Disable spend cap**. Depois
`Global file size limit` = 100 MB → **Save** → rodar `subir-o-que-falta.sh`.

🔴 **E a pergunta que não é sobre este arquivo:** se o teto religar depois, o limite volta a 50 MB e
**contrato novo acima de 50 MB passa a ser recusado pela tela**. O Cloud aceitou este de 86 MB. Não
é um passo da migração — é uma capacidade do produto que muda de valor. Decidir uma vez, e de
propósito.

⭐ **Nada está quebrado hoje:** produção ainda roda no Lovable Cloud, onde o arquivo está inteiro.
Isto só precisa estar resolvido **antes do corte**, não agora.

