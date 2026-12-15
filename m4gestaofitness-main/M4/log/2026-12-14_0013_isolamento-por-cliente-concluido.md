# Isolamento por cliente concluído (13–14/12/2026)

**O que foi feito** (ramo estrutura-fase1; banco real com «pode aplicar» a cada passo):
- 0255 Configurações · 0256 Contas (can_access_unit + tabelas) · 0257 12 funções de extrato/EVO · 0258 Acordo ·
  0259 Zelo (8 regras + care_can_create_role, que tinha bug «u ambíguo») · 0260 fotos do Zelo · 0261 pessoas (profiles) e
  arquivos (financiamentos, legal-contratos).
- Servidor: Configurações, Contas e membros do Zelo conferem «admin do cliente dono» (acessoCliente.server.ts).
- Em todo passo: visão do Gustavo idêntica antes/depois e acesso idêntico (acesso_gustavo.sql); teste com cliente
  fictício B no banco de teste.

**Lição:** autonomia geral não cobre o banco real — o sistema de segurança barrou a 0259 até o «pode aplicar» explícito.

**Fica com a plataforma, de propósito:** assessor (Matheus IV), app_flags, m4_admins, catálogos, user_roles/user_units.
**Vira por cliente na Fase 1:** row_order (ordem da DRE), finance_ia_sinonimos, care_maintenance_rules padrão.

**Próximo:** planta Fase 1b (cliente ≠ marca, pessoa única) aguarda 8 respostas; sócios após o contador (14/12).
