---
data: 2026-12-01T22:40:00Z
titulo: Care — marca Schwinn com os 15 itens da coleção do corehandf.com (ramo care-schwinn, 0143 não aplicada)
estado: EM ANDAMENTO
---

- **Pedido** — Gustavo, 01/12: «quero no m4 essa marca https://www.corehandf.com/pt-br/collections/schwinn e todos itens». A Schwinn não existia no Care.
- **Escopo** — a coleção pt-br e a en têm os mesmos 15 itens.
  - 5 bikes indoor: Aetherion 9-7600, Aetherion+ 9-7602, SC 5 9-7410, AC Sport 9-7340 e IC Classic 9-7420.
  - 10 consoles/acessórios: Zone, Cadence Pro, Echelon2 com e sem potência, kit de potência, suporte de celular, pedivela 4iiii, etiquetas, suporte de halteres e pedais Triple Link.
  - ⭐ Acessórios entram por ele ter dito «todos itens»: ficam na linha «Consoles e acessórios», sem medidas e com cardio_tipo null.
- **Banco** — a migration **0143_care_schwinn.sql** cria:
  - a marca Schwinn/cardio;
  - as linhas Aetherion, SC, AC, IC e Consoles e acessórios;
  - a linha de logo em marcas_logos;
  - 15 produtos com id = md5('sw0112:'||chave).
  - ⚠️ Número 0142 pulado: o ramo origin/concorrencia-porte-cnpj já usa esse número.
  - O teste em seco foi feito num DO block terminado em raise, que desfaz tudo. Resultado: 4 linhas de amostra, 3 com 3D, logo 1. **NÃO aplicada.**
- **Medidas** — só as do site. A AC Sport não tem medida no site e ficou em null. A Aetherion não tem altura no site. A medida do 3D vai na nota.
- **Fotos** — a oficial do site (Shopify) em /care/fotos/sw-*.webp, com fundo branco, até 677 px e q82.
  - Na pedivela 4iiii, nas etiquetas e no suporte de halteres usei a 2ª imagem do site (produto em fundo branco), não a 1ª.
- **3D, Aetherion e Aetherion+** — GLB oficial do configurador da Core (97600/97602, de ~/Downloads/corehandf-glb).
  - ⭐ O 1º Decimate direto (1,3%) quebrou o guidão e sumiu com o selim, porque os vértices vêm separados nas costuras.
  - Correção: remove_doubles 0,2 mm antes, um piso de 50 triângulos por peça e alvo de 100 mil triângulos. Os arquivos finais têm 3,4 e 3,6 MB.
  - ⚠️ O gltf-transform flatten+join estragou a escala (124 → 168 cm). Descartado.
- **3D, SC 5, AC Sport e IC Classic** — ECDESIGN corehealth/comp/Schwinn, conferidos por render contra a foto. ⚠️ A AC Sport do ECDESIGN tem a pintura antiga (prata); a nota diz isso.
- **Logo** — o claro é o Schwinn-Logo-Black da coleção, sem a frase «RIDE AS ONE», com aspecto 4,942. O escuro foi gerado: a palavra passa de preta a branca e o selo fica igual ao Schwinn-Logo-white oficial.
- **⚠️ Erro meu** — escrevi na nota que «o console funciona a pilha/gerador» sem fonte. Tirei antes de commitar.
- **Testes** — 2.136 passaram. 2 suites de finance falharam por não acharem os módulos *.functions.ts no worktree, o que é do ambiente: o ramo não mexe em src/.
- **Pendente** — o «pode publicar». Publicar = merge no main + aplicar a 0143 + conferir as 15 linhas. Material em ~/Downloads/schwinn-publicacao.
