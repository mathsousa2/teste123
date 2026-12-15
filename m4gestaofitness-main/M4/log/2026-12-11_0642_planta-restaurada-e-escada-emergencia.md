---
data: 2026-12-11T06:42:08Z
titulo: Planta do Zelo de Rio das Pedras restaurada do executivo; escada de emergência; ligações recolhidas
estado: APLICADO E CONFERIDO no preview (ramo configuracoes-nova), falta publicar
resumo: 0231 escada de emergência; 0232 backup das plantas; 0233 desenho do DXF da RDP em floors.<andar>.desenho; Zelo desenha «desenho»; Aricanduva extraída da 0303 em mockup, NÃO gravada
area: configuracoes, zelo
tipo: build
---

- **Planta «deformada» não era escala** — medido: DXF subsolo 35,3 × 20,7 m e térreo 37,4 m batem com o quadro do Zelo (10/m). O que se perdeu foi o DESENHO (parede de traço fino, sem portas/louças/vidros). Restaurar no MESMO quadro mantém as 180 máquinas no lugar.
- **Gustavo 11/12:** «sim, grava e segue pra aricanduva» (depois do mockup `tela-teste-restauro`); pediu que a recepção/entrada continuasse marcada — vem das zonas do Zelo, que seguem intactas como contorno.
- **0232** `backup_care_floorplans_20261211` (RLS, 2 linhas, conferida igual à atual). **0233** grava `floors.subsolo.desenho` e `floors.terreo.desenho` da RDP (paredes_cheias, paredes, escadas, portas, vidros, louças; origem AG-ARQ-AII-EXE-0101-LAY-R02.dxf). walls/stairs/zonas conferidos iguais ao backup.
- ⚠️ **0233 foi gravada pelo app logado** (read-modify-write de `data` pelo cliente supabase, mesmo JSON do arquivo), não pelo MCP — 55 KB de traços não se copiam à mão. O registro em `schema_migrations` com o nome 0233 é só uma conferência (raise se faltar o desenho). Rodar o .sql de novo é inócuo.
- **Zelo** (`zelo.equipamentos.tsx`): `FloorData.desenho`; quando existe, substitui walls/stairs no desenho; o snap da edição continua lendo walls. No main o Zelo segue desenhando walls até publicar.
- **0231** `m4_unidade_escadas.emergencia boolean default false`; caixa «Escada de emergência» na escada aberta; resumo «emergência ·».
- **Ligações recolhidas** (Gustavo: «deixe minimizado e embaixo dos andares/subsolos»): `BlocoLigacoes` embaixo dos andares, fechado, resumo com os nomes.
- **Aricanduva:** 0301 = detalhe de escada/acesso, 0305 = cobertura (treino externo), **0303 = térreo (esq.) + mezanino (dir.)**. Prédio 14,725 × 36,00 m = quadro 147,3 × 360; mapa X=(x−6,052)·10 (térreo) / (x−25,454)·10 (mezanino), Y=(6,307−y)·10. Mockup mostra alinhamento nos dois. ⏳ **NÃO gravado** — aguarda o «sim» dele.
- **Erro meu:** o primeiro mockup desenhou todas as máquinas com tamanho inventado (8 bancos viraram «caixinhas» coladas); corrigido para a medida do produto (length_cm × width_cm).
- Reversível: desenho = chave nova no jsonb (cópia integral em 0232); emergencia = coluna nova.
