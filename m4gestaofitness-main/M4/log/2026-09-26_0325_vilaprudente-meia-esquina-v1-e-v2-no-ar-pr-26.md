---
data: 2026-09-26T03:25:00Z
titulo: Vila Prudente — meia esquina v1 e v2 no ar (PR #26), conferidas como convidado
estado: NO AR, commit
---

- **Merge do Gustavo** — `origin/main` = `a40087a9` (merge do PR #26). O `894ed411` é ancestral dele (`git merge-base --is-ancestor`).
- **Produção, sem sessão** (Chrome headless com swiftshader, perfil limpo):
  - `https://m4gestaofitness.com.br/projetos/vilaprudentemeiaesquina` renderiza "Vila Prudente · Esquina falsa, academia recuada 6,43 m", "1º andar — academia 740 m²", sem o seletor de versões.
  - `https://m4gestaofitness.com.br/projetos/vilaprudentemeiaesquinav2` renderiza "Vila Prudente · Esquina falsa, recepção e academia recuadas 7,68 m", "1º andar — academia 710 m²", sem o seletor.
  - Nas duas, "Vagas travadas" aparece no Estacionamento e abre desligada. Farmácia à frente, totem na entrada.
- **`/projetos/vilaprudente`** responde 200.
- ⭐ **Fecha a pendência do registro `2026-09-26_0315`** — as duas páginas estão no ar.
- ⚠️ **Continuam abertas**:
  - Validar com o calculista os 2 pilares novos do fundo (fora do eixo 14,3/24,7).
  - Validar na prefeitura o totem no recuo frontal.
  - Confirmar o que o Gustavo quis dizer com "recuando tudo". Foi simulado como recepção e academia recuadas 15,35 m, a versão `esquina-toda-junto`, que só existe no seletor.
