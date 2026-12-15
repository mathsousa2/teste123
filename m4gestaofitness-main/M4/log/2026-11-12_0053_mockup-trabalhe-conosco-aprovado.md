---
data: 2026-11-12 00:53 UTC
titulo: Mockup do formulário «Trabalhe conosco» aprovado — duas portas (academia × equipe M4), unidade, área com «Outros»
estado: DESENHADO, nada implementado (mockup em rota descartável); cartão do site em c3bb50d2 NÃO publicado
resumo: Formulário de currículo aprovado no mockup (src/routes/tela-teste-curriculo.tsx, fora do git); faltam unidades, destinatário e prazo de guarda.
area: infra
tipo: registro
---

- **Pedido** — «trabalhe conosco em algumas das nossas academias ou na equipe m4 … na m4 em si ficam as pessoas que trabalham em todas academias ou em mais de 1, mas também seria interessante ter algo pra captar currículos para alguma unidade em específico»; «faz um mockup pra eu ver»; «pronto, gostei».
- **Cartão do site** — «Trabalhe conosco» com as duas portas (numa das academias / na equipe M4) — commit `c3bb50d2` no ramo `landing-marca`, ⚠️ **não publicado** (sem «pode publicar» depois dele).
- **Mockup aprovado** (`src/routes/tela-teste-curriculo.tsx`, rota `/tela-teste-curriculo`, ignorada pelo git, não envia nada):
  1. «Onde você quer trabalhar?» — Numa das nossas academias / Na equipe M4.
  2. «Em qual unidade?» (só academia; várias) — no real, do cadastro de unidades.
  3. «Em que área?» (opcional) — academia: Recepção, Professor(a)/instrutor(a), Limpeza, Manutenção, Gestão da unidade, **Outros**; equipe M4: Financeiro, Compras, Pessoas e RH, Jurídico, Tecnologia, **Outros**. ⭐ «Projetos e obras» **saiu** («é em outro lugar»). «Outros» abre «Qual área?» (pedido dele).
  4. Nome, e-mail, WhatsApp, LinkedIn (opcional), currículo PDF até 5 MB, texto livre, consentimento LGPD (12 meses, exclusão pelo contato@), «Enviar currículo».
- ⏳ **Pendente dele para implementar** — (a) unidades na lista: só abertas ou também em obra; (b) quem recebe: só contato@ ou também o gerente da unidade; (c) prazo de guarda (proposto 12 meses).
- **Para implementar** — tabela nova com RLS (insert anônimo só via server fn), arquivo em storage privado, e-mail pelo Resend para quem recebe + confirmação ao candidato; migration = 3 arquivos e aplicação pelo MCP.
- **Reversibilidade** — nada no banco, nada no ar; a rota de andaime some ao apagar o arquivo.
