---
data: 2026-12-15 03:02 UTC
titulo: Redes sociais entram na ficha da unidade (0307) e o site lê o Instagram de lá — o site NÃO herdava nada da ficha
estado: NÃO no main — ramo unidade-redes-sociais (65adbbfe), no preview (96501e2d); 0307 APLICADA no banco
resumo: m4_unidade_redes (6 redes, 1 linha por rede, RLS só-admin) + seção «Redes sociais» em Configurações › Unidades › Identificação; «Nossas academias» lê o Instagram da ficha (fixo como reserva); achado: endereço do site é fixo e diverge da ficha na RDP
area: infra
tipo: registro
---

- Pedido do Gustavo (15/12, durante o crachá Gaviões × M4): «deixe aqui na ficha da unidade as redes sociais para caso alterarmos os outros lugares herdem a alteração, assim como o endereço».
- **Achado:** o site público («Nossas academias») NÃO herda nada da ficha — usa `src/lib/m4/academias.ts` fixo (endereço, Instagram, horário). E já diverge na Rio das Pedras: site = Parque Maria Luiza, CEP 03453-000 (fonte declarada: contrato de locação); ficha (`m4_unidades`) = bairro Aricanduva, CEP 03453-100 (o mesmo da Aricanduva — parece copiado). Endereço NÃO foi ligado: aguarda o Gustavo dizer qual está certo.
- Feito: 0307 `m4_unidade_redes` (instagram, facebook, tiktok, youtube, whatsapp, site; PK unidade+rede; vazio = usuario null, nada se apaga; RLS select só-admin, escrita pelo servidor). Semeados os 3 Instagrams do site (RDP @gavioes24h_riodaspedras, ARI @academiagavioes24haricanduva, Taipas @academiagavioestaipas24h). Aplicada pelo MCP e conferida (3 linhas, RLS ligada).
- Tela: seção «Redes sociais» abaixo do horário, na aba Identificação; normaliza o que se cola (link inteiro, @, máscara do WhatsApp) e mostra o link de cada rede. Servidor: `salvarRedes` (exigirAdminDaUnidade) e `redesPublicasDasUnidades` (sem login, só unidades ativas com slug; falha → null e o site fica com o fixo).
- Site: `academias.ts` ganhou `slug` (liga o cartão à ficha); `NossasAcademias` usa o @ da ficha.
- Medido na pasta limpa (`git archive` + `bun install --frozen-lockfile`): tsc 0; vitest 209 arquivos / 2.804 testes passando (5 novos em `redesSociais.test.ts`, um deles amarra a lista ao CHECK da migration). Tela NÃO conferida por mim no preview ainda (SSO).
- Reversibilidade: `drop table public.m4_unidade_redes` e reverter o commit; o site volta ao fixo. Nada apagado.
- Pendente: (1) o Gustavo decidir o endereço da RDP; depois ligar endereço (e horário) do site à ficha; (2) crachá no sistema puxar o @ da ficha quando o crachá Gaviões × M4 for aplicado.
