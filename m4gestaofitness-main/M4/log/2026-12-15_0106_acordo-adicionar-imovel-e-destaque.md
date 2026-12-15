---
data: 2026-12-14
titulo: Acordo — «Adicionar» liga ao imóvel; frase da ficha com a unidade; por que o trecho não aparece destacado
estado: no preview, fora do main
resumo: painel de envio aceita `imovel` (grava imovel_id, tipo preenchido); moldura acha a unidade da ficha pelo contrato; destaque do trecho depende do leitor v2 e hoje 0 de 225 páginas têm posição
area: tela
tipo: build
---
- `ImportarContratoPanel`: `destino.imovel` opcional → `imovel_id` no insert (cast: coluna fora dos tipos gerados) e tipo inicial = uso do imóvel quando é academia/estacionamento; cabeçalho mostra «imóvel X». Só a linha do imóvel sem contrato passa o imóvel; o botão do topo não.
- `MolduraAcordo`: na ficha, unidade = `unitId` do contrato pela consulta `legalContratos` (mesma chave da lista). Lido 2× no preview: «Contratos e documentos de Rio das Pedras».
- Medido no preview (2× DOM/tela): IPTU de RDP = Academia (11 por conferir) + Estacionamento «Sem IPTU guardado · Adicionar».
- Destaque do trecho: `PaginaComDestaque` só pinta quando `legal_paginas.palavras` existe (leitor v2). Banco 14/12: 225 páginas, 0 com posição (origem null 130, pdf 95). O contrato de TESTE 6a8ad97f da rodada 10 (que tinha as posições) não existe mais no banco — não fui eu; não investiguei quem tirou.
- Nada gravado no banco; nenhum reenvio feito (reenviar pode tirar conferência).
- Reversível: ramo/preview; main intocado.
