---
data: 2026-11-27
titulo: Termômetro Gaviões (opcional, interno) — rede da Grande SP, check-ins de set/2026, planos nos agregadores
estado: preview
resumo: 0110–0112; 77 unidades do site oficial (71 com check-ins do ranking de set/2026, 18 com ativos da regional); com 71 unidades o perfil da região NÃO acompanha os check-ins (r≈0); termômetro mostra faixa da rede, Gaviões a até 5 km e regiões parecidas; porteira furada por um pipe (erro do assistente)
area: ferramentas
tipo: build
---

- Fontes: regionalalaminos.online (público; dados embutidos no JS: ativos, check-ins de agregadores, evasão, nota de auditoria, jan–out/2026, 21 unidades); unidadejaraguas.life (público: NPS jan–set; o formulário aceita gravação SEM login — há lançamento falso «Ago/2060» com propaganda); regionalriodaspedras.live exige login (não acessado); ranking «Agregadores Gympass + TotalPass» (imagem recebida pelo Gustavo) = SETEMBRO/2026 (20 unidades batem número a número com set/2026 da regional); academiagavioes.com.br/unidades (141 unidades; 84 com endereço na Grande SP; 77 ativas estudadas).
- Planos (páginas públicas, 26/11): Wellhub Basic+ em todas as 18 da regional; TotalPass TP1+ (11), TP2 (Diadema, Ipiranga, Vila Maria, Cajamar), TP3 (Pirituba); blog do TotalPass de set/2025 desatualizado em 7.
- Medido: com 18 unidades parecia haver relação fraca (B2+ 0,32; concorrência −0,51); com 71, todas as correlações ≈ 0 (ônibus 0,19). O termômetro NÃO prevê: faixa da rede (6.599–45.347 check-ins/mês, mediana 22.739), Gaviões a até 5 km e as 3 de região mais parecida, com o aviso.
- Suposições anotadas: «SANTANA» do ranking = Alto de Santana; «VILA 1» e «STUDIO» não identificados. Cajamar: site diz Santana de Parnaíba, mas R. dos Eucaliptos, 137 é Cajamar/Portais (mesmo bairro da Av. Resedá do Google/TotalPass).
- 🔴 ERRO DO ASSISTENTE: commit 5ccd… da 0112 passou com «1 bloqueio» da porteira porque o comando era `porteira | tail -1 && git commit` (o tail engole o código de saída). Era falso positivo (coordenadas lidas como cartão) — exceção declarada com motivo em scripts/porteira_do_cofre.py. Daqui em diante: `set -o pipefail` e conferir « 0 bloqueio» antes do commit.
- Dado interno: tabela regiao_termometro só do servidor (RLS); seção só no PDF interno e na tela sob clique; nunca no relatório para cliente. Planilha para preencher os ativos: ~/Downloads/estudo-ponto-bases/gavioes/ativos_a_preencher.csv.
- Reversível: drop table regiao_termometro (ou reaplicar 0110/0111 para voltar às 18).
