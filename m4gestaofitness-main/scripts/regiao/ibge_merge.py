# Junta os agregados do Censo 2022 por setor (filtro por prefixo de UF) num CSV só.
import csv, sys
pasta, prefixo, saida = sys.argv[1], sys.argv[2], sys.argv[3]
fontes = [
  ("Agregados_por_setores_basico_BR.csv", ["v0008","v0009"]),
  ("Agregados_por_setores_demografia_BR.csv", [f"V{n:05d}" for n in range(1006, 1042)]),
  ("Agregados_por_setores_caracteristicas_domicilio1_BR_20261021.csv", ["V00001","V00047","V00048","V00049","V00050"]),
  ("Agregados_por_setores_renda_responsavel_BR.csv", ["V06001","V06002","V06004","V06006"]),
]
dados, colunas = {}, []
def num(v):
  v = (v or "").strip()
  if v in ("", "X", ".", "-"): return ""
  return v.replace(",", ".")
for arq, cols in fontes:
  colunas += cols
  with open(f"{pasta}/{arq}", encoding="latin-1", newline="") as fh:
    r = csv.reader(fh, delimiter=";"); cab = next(r); ix = [cab.index(c) for c in cols]
    for linha in r:
      if not linha[0].startswith(prefixo): continue
      dados.setdefault(linha[0], {}).update({c: num(linha[i]) for c, i in zip(cols, ix)})
with open(saida, "w", newline="") as fh:
  w = csv.writer(fh); w.writerow(["cd_setor"] + [c.lower() for c in colunas])
  for k, d in dados.items(): w.writerow([k] + [d.get(c, "") for c in colunas])
print(len(dados), "setores")
