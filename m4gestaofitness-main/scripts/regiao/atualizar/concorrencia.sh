#!/bin/bash
# Envia a CONCORRÊNCIA (regiao_concorrente, montada no banco local por scripts/regiao/carregar_concorrencia.py) ao Supabase.
# Substitui a tabela inteira (dado nosso, recoletado a cada rodada), em lotes, com banco + WAL medidos antes de cada lote.
# Uso: concorrencia.sh   ·   SO_LOCAL=1 concorrencia.sh (ensaio)
. "$(dirname "$0")/comum.sh"
COLS="rede, unidade, endereco, bairro, cidade, uf, cep, geom, localizado_por, status, planos, preco_min, matricula, wellhub_status, wellhub_plano, wellhub_fonte, totalpass_status, totalpass_plano, totalpass_fonte, cnpj, url, coletado_em, modalidades, iptu_area, iptu_unid, iptu_pav, iptu_uso"
enviar regiao_concorrente "$COLS" "select $COLS from regiao_concorrente order by rede, cidade, unidade" "true"
avisar "Concorrência enviada: $(Rv "select count(*) from regiao_concorrente") unidades"
