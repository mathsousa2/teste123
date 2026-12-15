---
data: 2026-12-10 20:36 UTC
titulo: Máquinas e marcas da M4 num cadastro só — ideia aprovada em princípio; cópia das 180 máquinas de RDP com posição (0214) antes do redesenho
estado: CÓPIA APLICADA E CONFERIDA (0214, banco compartilhado com produção); redesenho DESENHADO EM CONVERSA, NADA IMPLEMENTADO
resumo: catálogo (care_products, 1.945) vira catálogo M4 e care_machines vira «filial» da máquina por unidade; marcas num cadastro único com categoria; 180 máquinas não precisam valer agora, QR muda com a URL nova; backup_care_*_20261210 = 180/180 com posição, 2 plantas, 3 unidades, 0 diferenças
area: care
tipo: registro
---

- **Gustavo, 10/12**: tirar as máquinas «do banco do care e do patio» e ter um banco só da M4; um banco de TODAS as marcas (bancos, máquinas, sistema de academia, agregador…) com categoria; ao montar o Pátio, a unidade cria a «filial» da máquina com link próprio/QR — ficha principal da M4 + ficha individual por unidade.
- **Medido antes de opinar**: `care_products` 1.945 (todos aprovados) é o catálogo, que o Pátio só lê (`patioCatalog.ts`); `care_machines` 180, todas de Rio das Pedras, com `seq_number`, posição (`map_x/y/floor/rotation`), foto e QR em `/zelo/m/<code>`; `care_units` (ARI/TAI/RDP) ligado por `m4_unidades.care_unit_id`. Marcas em 4 lugares: `care_brands` (32 linhas = 16 marcas × setor), `marcas_logos` (16), `m4_marcas` (só gavioes/franqueadora), `m4_agregadores` (Wellhub, TotalPass); sistema (EVO) e banco só como texto.
- **Minha recomendação** (dada na conversa): promover o que existe em vez de criar paralelo; marca com VÁRIAS categorias; setor (cardio/musculação/peso livre) vira dado do modelo, não da marca.
- **Gustavo**: «as 180 maquinas nao precisam valer agora, precisamos de um backup delas e da posiçao delas para depois incluirmos da nova maneira» e «qr codes vao ter que mudar pela estrutura nova de url» (a de painéis por unidade, /gavioes/<unidade>/...).
- **0214_backup_maquinas_rdp**: `backup_care_machines_20261210` (care_machines + nome/nome secundário/código/setor do modelo + marca + unidade), `backup_care_floorplans_20261210`, `backup_care_units_20261210`; RLS ligado, sem policy, sem grant a anon/authenticated. **Conferido**: 180 = 180, 180 com posição, 0 sem nome do modelo, 0 diferenças (id, posição, produto, número) contra o original; 2 plantas; 3 unidades.
- ⚠️ As tabelas originais ficaram intactas e o Zelo continua usando-as em produção — nada foi apagado nem desligado.
- ⏳ Aberto: decisão (a) marca com uma ou várias categorias; depois mockup (Catálogo M4 › ficha › filial na unidade, e marcas) antes de mexer no banco.
- **Reversível**: drop das 3 tabelas de cópia.
