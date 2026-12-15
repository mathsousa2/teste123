---
data: 2026-12-10 20:51 UTC
titulo: Catálogo M4 = catálogo do Zelo na identidade M4; máquina guarda todos os seus dados e só aponta para a marca; «Sistema de seleção» sai (carga já diz)
estado: DECISÃO + MOCKUP (andaime /tela-teste-maquinas, fora do git), NADA IMPLEMENTADO
resumo: bateria de peso = pino seletor; exceção medida Lock N Load em 42 máquinas Nautilus vira opção da carga; marca guarda só o que é dela (categorias, site, linhas, logo)
area: care
tipo: registro
---

- **Gustavo, 10/12**: «a versão principal do catálogo da m4 seria basicamente isso porém na identidade m4 não zelo» (sobre /zelo/equipamentos, diálogo «Editar produto»).
- **Gustavo, 10/12, sobre o que vai para onde**: «cada máquina vai para o banco categorizada com todas informações particulares da máquina … e depois só conectamos a máquina da m4 à marca como "propriedade" da marca ligando os 2». A máquina não herda campos da marca; a marca não copia nada da máquina.
- **Gustavo, 10/12, sobre o sistema de seleção**: «está repetindo informação, a carga que está preenchida acima significa isso "sistema de seleção" -> bateria de peso = pino seletor».
- **Medido**: care_selection_systems = Pino seletor (383 produtos; padrão de BootyBuilder, GluteBuilder, Newtech, Technogym) e Lock N Load® (42 produtos, exclusivo Nautilus). Proposta no mockup: a carga ganha a opção «Bateria de peso (Lock N Load)», e o campo à parte some. Hoje o campo está em src/routes/zelo.equipamentos.tsx ~l.2547–2600 (caixa roxa «padrão <marca>»).
- **Mockup**: aba Máquinas = grade (4 reais: SGS, PL-HSQ, PL-XSQ, PL-AB com foto) → ficha editável na identidade M4 (Nome · Marca como ligação + linha + código · Tipo e carga · Agrupamento muscular com subgrupos · Medidas e estações · Manutenção preventiva derivada da carga · Foto · Ocupa no piso · Página do fabricante). Aba Marcas → ficha GluteBuilder (categorias, site, linhas, logo, lista das máquinas que apontam para ela).
- ⚠️ **Erro meu**: perguntei «agrupamentos = linhas ou músculos?», e ele disse que tinha falado errado. A pergunta serviu para ele corrigir, mas eu tinha lido «agrupamento» como coisa da marca.
- ⚠️ **Proposta ainda não decidida por ele**: a linha da marca (Selectorized, Plate Loaded…) ficar cadastrada na marca e só escolhida na máquina.
- **Reversível**: nada no banco nem no código de produção.
