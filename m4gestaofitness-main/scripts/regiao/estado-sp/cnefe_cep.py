# Lê o CNEFE de SP (stdin, CSV ';') e grava o centróide de cada CEP dos municípios FORA da Grande SP: cep;mun;n;lat;lon
import sys, csv
rm = {l.split('|')[0] for l in open(sys.argv[1]) if l.strip()}
r = csv.reader(sys.stdin, delimiter=';'); cab = next(r); ix = {c: i for i, c in enumerate(cab)}
im, ic, ila, ilo = ix['COD_MUNICIPIO'], ix['CEP'], ix['LATITUDE'], ix['LONGITUDE']
cep = {}
for row in r:
    m = row[im]
    if m in rm: continue
    try: la = float(row[ila]); lo = float(row[ilo])
    except ValueError: continue
    a = cep.get(row[ic])
    if a is None: cep[row[ic]] = [m, 1, la, lo]
    else: a[1] += 1; a[2] += la; a[3] += lo
w = csv.writer(open('cep.csv', 'w'), delimiter=';')
for c, (m, n, la, lo) in cep.items(): w.writerow([c, m, n, round(la / n, 6), round(lo / n, 6)])
print(len(cep), 'CEPs', file=sys.stderr)
