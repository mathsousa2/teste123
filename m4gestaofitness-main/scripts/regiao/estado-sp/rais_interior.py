# RAIS 2025 (estabelecimentos) do estado de SP FORA da Grande SP → vínculos por CEP, no mesmo formato de regiao_emprego.
# Mesmas regras da Grande SP (conferidas em Barueri): estab = com vínculo ativo; 50+ = tamanho ≥ 6; 250+ = tamanho ≥ 8.
# Saída: cep;lon;lat;estab;vinc;vinc_50mais;vinc_250mais;estab_50mais;por_subsetor(json);cd_mun — CEP sem ponto no CNEFE fica fora.
import csv, collections, json, sys
rm6 = {l.strip() for l in open('../rais/rmsp_ibge6.txt') if l.strip()}
cep = {}
for c, m, n, la, lo in csv.reader(open('cep.csv'), delimiter=';'): cep[c] = (m, lo, la)
r = csv.reader(open('../rais/rais_interior.csv')); h = next(r); ix = {c: i for i, c in enumerate(h)}
A = {}; sem = 0; vsem = 0
for row in r:
    m6 = row[ix['Município - Código']]
    if m6 in rm6: continue
    v = int(row[ix['Qtd Vínculos Ativos']] or 0)
    c = row[ix['CEP Estab']].strip().zfill(8)
    if c not in cep: sem += 1; vsem += v; continue
    t = int(row[ix['Tamanho Estabelecimento - Código']] or 0); s = row[ix['IBGE Subsetor - Código']].strip()
    a = A.get(c)
    if a is None: a = A[c] = [0, 0, 0, 0, 0, collections.Counter()]
    if v > 0: a[0] += 1
    a[1] += v
    if t >= 6: a[2] += v
    if t >= 8: a[3] += v
    if t >= 6 and v > 0: a[4] += 1
    if v: a[5][s] += v
w = csv.writer(open('rais.csv', 'w'), delimiter=';')
for c, a in A.items():
    if a[1] == 0 and a[0] == 0: continue
    m, lo, la = cep[c]
    w.writerow([c, lo, la, a[0], a[1], a[2], a[3], a[4], json.dumps(dict(a[5]), separators=(',', ':')), m])
print(len(A), 'CEPs com estabelecimento;', sem, 'linhas sem CEP localizado (', vsem, 'vínculos)', file=sys.stderr)
