# Índice de consolidação — de qual arquivo do `log/` saiu cada seção

> Escrito **apenas** pelo processo de consolidação. Nenhuma sessão edita este arquivo à mão.
> É a memória que torna a geração **idempotente**: arquivo que já está aqui não é consolidado
> de novo, e número atribuído nunca é reatribuído.

**Congelado antes do modelo novo:** as seções **S1 a S339** foram escritas no modelo antigo,
diretamente nos capítulos, sem arquivo de origem em `M4/log/`. Elas não aparecem nesta tabela
e **não devem ser regeneradas**.

**Último número atribuído: S429** · consolidação de **2026-09-05**, 86 seções (S344–S429).

## Onde mora cada capítulo

| capítulo | seções | onde | o que é |
|---|---|---|---|
| `M4/Documento_Bruto.md` | S1 – S329 | **Projeto** | história, escrita à mão, congelada |
| `M4/Documento_Bruto_Cap3.md` | S330 – S334 | **Projeto** | história, escrita à mão, congelada |
| `M4/Documento_Bruto_Cap4.md` | S335 – S339 **e** S343 | **Projeto** | história, congelada |
| `M4/Documento_Bruto_Cap5.md` | S340 – S342 | **Projeto** | história, congelada |
| `Documento_Bruto_Cap6.md` | **S344 – S429** | 🔴 **só no Mac** (`~/Downloads/M4_Documentos/`) | **gerado** do `log/` |

⚠️ **O Cap6 não está no Projeto, e é de propósito.** Ele é **derivado**: 502.212 bytes que já
existem no Projeto como os 87 arquivos de `M4/log/`. Guardá-lo aqui custaria ~180.000 do teto
(a base iria de 1.223.273 para ~1.403.000, de 61% para ~70%) para armazenar a segunda cópia da
mesma coisa. ⭐ **Quem precisa do conteúdo lê o `log/`; quem precisa da ordem lê esta tabela ou
regenera o capítulo.** É exatamente a válvula descrita no §6 da convenção, usada pela primeira vez.

⚠️ **A ordem entre capítulos não é a dos arquivos.** Em 01/09 houve colisão: o `Cap5` gravou uma
**S340** às 16:45 a partir de uma leitura anterior à consolidação das 16:21. Como a seção deste
lado é **derivada**, foi ela que cedeu o número — **S340 → S343**, que fica no `Cap4`.
⭐ **Renumerar o lado derivado custa um campo nesta tabela. Renumerar o lado escrito à mão
custaria reescrever texto que já é citado.** É a vantagem prática do modelo novo, na primeira
vez que foi cobrada.

## A única transformação que a geração faz no corpo

O corpo de cada arquivo entra **verbatim**, com uma exceção mecânica: os títulos internos são
**rebaixados em bloco** para caber sob o `###` da seção — o `##` de um arquivo vira `####`, o
`###` vira `#####`, e assim por diante, preservando a hierarquia relativa. **Texto, números,
tabelas e sinais ficam byte a byte.** 52 dos 86 arquivos não precisaram de ajuste nenhum.
⭐ **A cópia exata é sempre a de `M4/log/`.**

| arquivo em `M4/log/` | seção | consolidado em |
|---|---|---|
| `2026-09-01_1810_registro-sem-escritor-compartilhado.md` | **S343** (nasceu S340, renumerada às 17h) | 2026-09-01 (manual, primeira geração) |
| `2026-09-01_1630_gargalo-da-auditoria-e-o-coletor.md` | **S344** | 2026-09-05 (geração do Cap6) |
| `2026-09-01_1638_prompt-do-coletor-e-o-terceiro-zero-silencioso.md` | **S345** | 2026-09-05 (geração do Cap6) |
| `2026-09-01_1650_conferencia-do-coletor-e-a-prova-de-completude.md` | **S346** | 2026-09-05 (geração do Cap6) |
| `2026-09-01_1705_conferencia-54b-e-o-get-diff-que-mistura.md` | **S347** | 2026-09-05 (geração do Cap6) |
| `2026-09-01_1730_publicado-e-eu-escrevi-no-capitulo-consolidado.md` | **S348** | 2026-09-05 (geração do Cap6) |
| `2026-09-01_1755_correcao-o-sales-dump-e-um-mes-so.md` | **S349** | 2026-09-05 (geração do Cap6) |
| `2026-09-01_1835_legal-acesso-por-unidade-e-arvore-no-ar.md` | **S350** | 2026-09-05 (geração do Cap6) |
| `2026-09-01_1855_conferencia-do-coletor-de-vendas-e-o-corte-de-1000.md` | **S351** | 2026-09-05 (geração do Cap6) |
| `2026-09-01_1900_leandro-entrou-e-o-aceite-travava.md` | **S352** | 2026-09-05 (geração do Cap6) |
| `2026-09-01_1905_corte-de-1000-fechado-na-limpeza-de-vendas.md` | **S353** | 2026-09-05 (geração do Cap6) |
| `2026-09-01_1915_primeira-importacao-de-checkins-pelo-chrome.md` | **S354** | 2026-09-05 (geração do Cap6) |
| `2026-09-01_1920_aceite-do-finance-e-do-care-por-analogia.md` | **S355** | 2026-09-05 (geração do Cap6) |
| `2026-09-01_1940_agosto-fechado-e-a-janela-de-vendas-ignorada.md` | **S356** | 2026-09-05 (geração do Cap6) |
| `2026-09-01_1945_unidade-na-barra-do-legal.md` | **S357** | 2026-09-05 (geração do Cap6) |
| `2026-09-01_1952_julho-da-rdp-importado-com-vendedor-desconto-e-plano.md` | **S358** | 2026-09-05 (geração do Cap6) |
| `2026-09-01_2000_unidade-no-celular-e-subtitulo-para-todo-mundo.md` | **S359** | 2026-09-05 (geração do Cap6) |
| `2026-09-01_2005_primeiro-resultado-da-auditoria-32-itens-nao-fecham.md` | **S360** | 2026-09-05 (geração do Cap6) |
| `2026-09-01_2015_tabela-de-planos-e-auditoria-de-preco-limpa.md` | **S361** | 2026-09-05 (geração do Cap6) |
| `2026-09-01_2035_correcao-comparei-a-coluna-errada-628-contratos-abaixo-da-tabela.md` | **S362** | 2026-09-05 (geração do Cap6) |
| `2026-09-01_2055_arvore-do-legal-ganhou-a-linha-do-care.md` | **S363** | 2026-09-05 (geração do Cap6) |
| `2026-09-01_2055_auditoria-de-repasse-fechou-as-tres-pernas.md` | **S364** | 2026-09-05 (geração do Cap6) |
| `2026-09-01_2115_mapa-das-sete-auditorias.md` | **S365** | 2026-09-05 (geração do Cap6) |
| `2026-09-01_2115_posicao-e-tipo-e-o-iframe-que-mede-tela-estreita.md` | **S366** | 2026-09-05 (geração do Cap6) |
| `2026-09-01_2135_sonda-de-38-caminhos-e-o-members-basic.md` | **S367** | 2026-09-05 (geração do Cap6) |
| `2026-09-01_2135_tarifa-do-totalpass-testada-e-o-modelo-reprovou.md` | **S368** | 2026-09-05 (geração do Cap6) |
| `2026-09-01_2150_sonda-conferida-parametro-a-parametro.md` | **S369** | 2026-09-05 (geração do Cap6) |
| `2026-09-01_2155_documentacao-oficial-da-evo-e-sonda-nas-tres.md` | **S370** | 2026-09-05 (geração do Cap6) |
| `2026-09-01_2205_modelos-da-api-cruzados-com-as-auditorias.md` | **S371** | 2026-09-05 (geração do Cap6) |
| `2026-09-01_2210_a-sonda-mede-permissao-e-so-isso.md` | **S372** | 2026-09-05 (geração do Cap6) |
| `2026-09-01_2220_conserto-da-sonda-e-a-terceira-mudanca-de-permissao.md` | **S373** | 2026-09-05 (geração do Cap6) |
| `2026-09-01_2240_ficha-de-categoria-iptu-com-porta-e-o-chao-do-modulo.md` | **S374** | 2026-09-05 (geração do Cap6) |
| `2026-09-01_2340_faturamento-dos-agregadores-em-agosto-e-o-wellhub-que-nao-passa-por-ari-e-tai.md` | **S375** | 2026-09-05 (geração do Cap6) |
| `2026-09-02_0015_o-que-o-dre-e-o-motor-de-auditoria-precisam-e-o-que-descobri-no-banco.md` | **S376** | 2026-09-05 (geração do Cap6) |
| `2026-09-02_1040_banco-x-evo-o-grao-da-comparacao-e-o-gancho-de-automacao-que-ja-existe-vazio.md` | **S377** | 2026-09-05 (geração do Cap6) |
| `2026-09-02_1100_rh-e-a-chave-que-falta-para-classificar-pix-de-saida-e-o-extrato-nao-traz-cpf.md` | **S378** | 2026-09-05 (geração do Cap6) |
| `2026-09-02_1409_papeis-por-categoria-no-ar-e-a-linha-que-marcaria-todo-iptu-como-incompleto.md` | **S379** | 2026-09-05 (geração do Cap6) |
| `2026-09-02_1437_a-linha-que-ficou-para-tras-consertada-e-a-prova-nos-dois-sentidos.md` | **S380** | 2026-09-05 (geração do Cap6) |
| `2026-09-02_1503_publicado-tres-builds-de-uma-vez-e-a-conferencia-em-producao.md` | **S381** | 2026-09-05 (geração do Cap6) |
| `2026-09-02_1617_o-email-do-convite-chegou-o-convite-e-que-se-aceitava-sozinho.md` | **S382** | 2026-09-05 (geração do Cap6) |
| `2026-09-02_1627_publicado-o-conserto-do-convite-e-o-webhook-de-entrega-enfim-existe.md` | **S383** | 2026-09-05 (geração do Cap6) |
| `2026-09-02_1644_qr-reportar-cai-na-selecao-de-unidade-e-a-tela-nao-responde.md` | **S384** | 2026-09-05 (geração do Cap6) |
| `2026-09-02_1650_o-laco-fechou-delivered-em-2-4-segundos-e-tres-achados-do-teste.md` | **S385** | 2026-09-05 (geração do Cap6) |
| `2026-09-02_1650_prompt-do-conserto-do-qr-reportar.md` | **S386** | 2026-09-05 (geração do Cap6) |
| `2026-09-02_1950_qr-reportar-corrigido-e-conferido.md` | **S387** | 2026-09-05 (geração do Cap6) |
| `2026-09-02_2115_seis-entregas-confirmadas-e-o-convite-que-nao-deve-mais-ser-reenviado.md` | **S388** | 2026-09-05 (geração do Cap6) |
| `2026-09-02_2125_o-email-do-m4-cai-na-caixa-de-entrada-e-o-link-cru-do-supabase-aparece-na-tela.md` | **S389** | 2026-09-05 (geração do Cap6) |
| `2026-09-03_1617_o-leitor-sabe-a-categoria-o-repo-clonado-e-tres-portas-que-o-navegador-abria.md` | **S390** | 2026-09-05 (geração do Cap6) |
| `2026-09-03_1630_prompt-da-pendencia-44-escrito-e-nao-enviado-a-fila-do-lovable-estava-ocupada.md` | **S391** | 2026-09-05 (geração do Cap6) |
| `2026-09-03_1640_a-44-construida-e-o-convite-que-se-apaga-antes-de-ser-lido.md` | **S392** | 2026-09-05 (geração do Cap6) |
| `2026-09-03_1650_gabarito-no-ar-e-a-regra-do-revoke-que-eu-acertei-pela-metade-duas-vezes.md` | **S393** | 2026-09-05 (geração do Cap6) |
| `2026-09-03_1722_primeiro-codigo-escrito-por-mim-e-o-que-o-shell-do-mac-nao-faz.md` | **S394** | 2026-09-05 (geração do Cap6) |
| `2026-09-03_1740_o-laco-fechou-o-denominador-vem-do-gabarito-e-o-numero-nao-se-mexeu.md` | **S395** | 2026-09-05 (geração do Cap6) |
| `2026-09-03_1834_a-primeira-copia-do-banco-que-nao-mora-no-lovable.md` | **S396** | 2026-09-05 (geração do Cap6) |
| `2026-09-03_1905_o-leitor-parou-de-conhecer-campo-por-nome.md` | **S397** | 2026-09-05 (geração do Cap6) |
| `2026-09-03_1930_a-chave-que-nao-existe-e-o-botao-que-ja-estava-no-app.md` | **S398** | 2026-09-05 (geração do Cap6) |
| `2026-09-03_1941_o-botao-de-export-que-existia-desde-julho-e-o-download-que-nao-desce-pasta.md` | **S399** | 2026-09-05 (geração do Cap6) |
| `2026-09-03_1948_o-dump-abriu-e-as-senhas-vieram-doze-hashes-bcrypt-contra-a-documentacao.md` | **S400** | 2026-09-05 (geração do Cap6) |
| `2026-09-03_1955_o-arame-de-tropeco-disparou-em-mim.md` | **S401** | 2026-09-05 (geração do Cap6) |
| `2026-09-03_2015_as-24-que-o-anon-alcanca-a-parede-esta-de-pe-e-e-convencao.md` | **S402** | 2026-09-05 (geração do Cap6) |
| `2026-09-04_1210_o-legal-nao-tem-porta-e-a-conciliacao-vira-ato-de-dois-lados.md` | **S403** | 2026-09-05 (geração do Cap6) |
| `2026-09-04_1445_o-alarme-do-lovable-e-de-ontem-e-parte-dele-fui-eu.md` | **S404** | 2026-09-05 (geração do Cap6) |
| `2026-09-04_1525_o-leitor-que-le-a-ficha-do-banco-esta-no-ar.md` | **S405** | 2026-09-05 (geração do Cap6) |
| `2026-09-04_1536_o-tutorial-do-caldeira-e-de-maio-e-o-metodo-dele-envelheceu.md` | **S406** | 2026-09-05 (geração do Cap6) |
| `2026-09-04_1600_a-marca-parou-de-dizer-contrato-e-o-mapa-parcial-que-virou-prompt-incompleto.md` | **S407** | 2026-09-05 (geração do Cap6) |
| `2026-09-04_1606_o-runbook-da-migracao-e-os-dois-papeis-que-o-dump-nao-traz.md` | **S408** | 2026-09-05 (geração do Cap6) |
| `2026-09-04_1615_o-primeiro-iptu-passou-a-corrente-e-o-erro-que-e-terminal-por-desenho.md` | **S409** | 2026-09-05 (geração do Cap6) |
| `2026-09-04_1740_dez-de-onze-e-a-cadeia-que-so-extrai-uma-vez-na-vida.md` | **S410** | 2026-09-05 (geração do Cap6) |
| `2026-09-04_1755_onze-de-onze-e-o-laco-que-fechou-sozinho.md` | **S411** | 2026-09-05 (geração do Cap6) |
| `2026-09-04_1825_a-porta-do-legal-esta-de-pe-e-os-tres-desvios-que-so-o-diff-mostrou.md` | **S412** | 2026-09-05 (geração do Cap6) |
| `2026-09-04_1830_a-porta-sao-tres-undefined-e-a-soma-que-a-primeira-avulsa-envenenaria.md` | **S413** | 2026-09-05 (geração do Cap6) |
| `2026-09-04_1840_o-valor-compensado-apareceu-e-a-conciliacao-nao-enxerga-o-iptu.md` | **S414** | 2026-09-05 (geração do Cap6) |
| `2026-09-04_1850_a-divergencia-do-dia-20-saiu-do-escuro-e-o-agente-disse-que-nao-viu.md` | **S415** | 2026-09-05 (geração do Cap6) |
| `2026-09-04_1905_a-ficha-parou-de-conhecer-campo-por-nome-e-a-copia-que-ja-tinha-divergido.md` | **S416** | 2026-09-05 (geração do Cap6) |
| `2026-09-04_1920_a-ultima-frase-que-mentia-e-um-numero-de-teste-que-ninguem-mediu.md` | **S417** | 2026-09-05 (geração do Cap6) |
| `2026-09-04_1930_tudo-publicado-o-que-o-dia-fez-e-o-que-ficou-sem-medir.md` | **S418** | 2026-09-05 (geração do Cap6) |
| `2026-09-04_1935_a-porta-passou-a-saber-continuar-e-o-p0-que-ninguem-declarou.md` | **S419** | 2026-09-05 (geração do Cap6) |
| `2026-09-04_1955_o-claude-md-parou-de-mentir-sobre-o-proprio-estado.md` | **S420** | 2026-09-05 (geração do Cap6) |
| `2026-09-04_2010_o-claude-md-commitado-e-a-copia-velha-que-eu-quase-gravei-por-cima.md` | **S421** | 2026-09-05 (geração do Cap6) |
| `2026-09-05_0015_o-aviso-antes-de-reler-e-o-quarto-numero-que-eu-errei.md` | **S422** | 2026-09-05 (geração do Cap6) |
| `2026-09-05_0019_o-m4-esta-de-pe-no-supabase-do-gustavo.md` | **S423** | 2026-09-05 (geração do Cap6) |
| `2026-09-05_0025_as-senhas-sobreviveram-e-o-banco-fechou-em-295-constraints.md` | **S424** | 2026-09-05 (geração do Cap6) |
| `2026-09-05_0030_nada-a-somar-parou-de-ser-zero-e-o-comando-de-aceite-que-eu-nunca-rodei.md` | **S425** | 2026-09-05 (geração do Cap6) |
| `2026-09-05_0030_o-grep-do-aceite-nao-podia-bater-com-a-suite-e-eu-cobrei-que-batesse.md` | **S426** | 2026-09-05 (geração do Cap6) |
| `2026-09-05_0038_as-123-fotos-sairam-do-lovable-pela-primeira-vez.md` | **S427** | 2026-09-05 (geração do Cap6) |
| `2026-09-05_0049_o-oauth-do-google-sai-do-plano-e-a-prova-veio-do-proprio-login-de-hoje.md` | **S428** | 2026-09-05 (geração do Cap6) |
| `2026-09-05_0052_as-quatro-telas-conferidas-em-producao-e-a-leitura-unica-que-quase-virou-alarme.md` | **S429** | 2026-09-05 (geração do Cap6) |
