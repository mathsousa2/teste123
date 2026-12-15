---
data: 2026-12-11 08:07 UTC
titulo: Catálogo M4 com ficha técnica e crachá (sem QR) para os 1.945 itens — lido das mesmas tabelas do Care/Pátio, nada transferido
estado: NÃO no main — ramo configuracoes-nova (ba3a5dde), preview avançado
resumo: o Catálogo M4 JÁ É care_products (Care e Pátio leem as mesmas care_*); a ficha agora puxa linha, carga, seleção, músculos, ficha pesquisada (care_product_specs) e foto assinada; lacunas são do próprio banco
area: care
tipo: registro
---

- **Pedido dele (11/12):** «faça versão crachá e ficha técnica para todas as máquinas» (mockup `/tela-teste-maquinas`, formatos A e B) e «fazendo isso as informações já completam?».
- **Crítica dele antes:** «ficha do modelo tá completamente incompleta». ⚠️ **Erro meu:** fiz formulário do zero só com o que a minha função grava, em vez de ligar ao cadastro que já existe.
- **«é só transferir do Care e do Pátio» — medido:** o Pátio (`patioCatalog.ts`, `FichaMaquina.tsx`) lê `care_products`, `care_models`, `care_product_muscle_groups`, `care_product_specs`; `proj_equipamentos` tem 0 linhas. Não há banco paralelo: o Catálogo M4 é a mesma tabela. O que faltava era a tela ler todos os campos.
- **Preenchimento medido (1.945 itens; máquinas = 1.203):** foto 1.942; 3D 1.084 (máquinas 677); código 1.895; linha 1.938; carga 1.215 (máquinas 1.189); medidas C×L×A 1.116 (máquinas 684); músculos 1.377 (máquinas 1.193); ficha pesquisada 1.269 (máquinas 1.103); página do fabricante 1.915.
- **Dado no banco em lugar diferente (NÃO copiado, aguarda «sim»):** altura em `care_product_specs.campos.medidas_cm` para 150 dos 820 sem altura; C/L para 7 dos 326; carga em `care_product_specs.carga` para 173 sem `load_type`.
- **Código:** `FichaDoCatalogo.tsx` (A · Ficha técnica com Identificação, Tipo e carga, Músculos, Medidas, Preventiva, ficha pesquisada com selo da fonte — oficial/pela foto/fontes divergem/não encontrado —, documentos, Na rede; B · Crachá com número interno no lugar do QR). `lerItemDoCatalogo` ampliado. Foto: `photo_url` é caminho no armazenamento (`products/…`) → `useCarePhotoUrl` (o mesmo do Care); a primeira versão mostrou imagem quebrada.
- **Conferido no preview:** item 27 (HS-RW) — ficha técnica com linha Select, Pino seletor, Costas, 132×86×186, ficha pesquisada completa; crachá com foto.
- **Conferências:** tsc; vitest 185/2.599; build; porteira 0.
- ⚠️ **Pendentes:** edição ainda é o formulário curto (não alcança linha, carga, músculos, medidas, foto, 3D); pergunta dele sobre a RECEPÇÃO sumida na planta de Rio das Pedras ainda não respondida; página do QR da peça não existe.
