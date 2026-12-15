---
data: 2026-12-14
titulo: Acordo — subcategorias de Imóvel uma linha por imóvel; arquivos da cadeia na ficha
estado: no preview, fora do main
resumo: Locação/IPTU/… listam os imóveis ativos da unidade com o contrato ligado (imovel_id, 0207); DocumentosDaCadeia mudou da lista para a ficha, com a frase e o teste acompanhando
area: tela
tipo: build
---
- Pedido do Gustavo (14/12): a lista da Locação ainda estava no visual antigo; «locação tá vinculada direto aos imóveis, não se esqueça».
- Medido no banco (RDP): Locação primário → imóvel Academia (conferido); secundário → Estacionamento, Av. Rio das Pedras 262 (lido); IPTU → Academia. «ACADEMIA»/«ESTACIONAMENTO» da lista eram os nomes dos imóveis.
- `imoveisDoAcordo` (src/lib/m4/imoveis.functions.ts): imóveis ativos, acesso por `legal_pode_unidade`; endereço do principal vem da unidade. `listContratos` ganhou `imovelId` (consulta à parte com `as never`: a coluna não está nos tipos gerados).
- Lista: uma linha por contrato, nome do imóvel + endereço, selo de posição, valor/mês em coluna, situação («n por conferir», «Tudo conferido», estado da leitura); imóvel sem contrato → «Adicionar»; contrato sem imóvel → grupo «Não ligado a um imóvel» (não ligado ≠ não tem). Linha abre a ficha.
- `DocumentosDaCadeia` → `src/components/legal/DocumentosDaCadeia.tsx`, usado só na ficha (bloco «Documentos», largura toda). Ações e `confirm` iguais. Frase de extração falha: «…em Documentos, na ficha do contrato»; `legalPuro.test.ts` atualizado (e vigia que não diga mais «lista de contratos»).
- Medido: tsc limpo nos arquivos, build ok, 2789/2789 no worktree; DOM do preview lido duas vezes (Locação: Academia R$ 38.000 Tudo conferido / Estacionamento R$ 12.000 3 por conferir; ficha: Documentos 1102 px).
- Falta: «Adicionar» do imóvel sem contrato abre a gaveta comum, sem ligar ao imóvel (o painel de envio não recebe imóvel); saudação da ficha sem a unidade.
- Reversível: ramo/preview; main intocado; nada gravado no banco.
