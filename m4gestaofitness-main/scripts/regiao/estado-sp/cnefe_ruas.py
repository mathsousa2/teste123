# Lê o CNEFE de SP (stdin, CSV ';') e grava UMA LINHA POR RUA dos municípios FORA da Grande SP, com os números e as posições:
#   cd_mun;logradouro;numeros{};lons{};lats{};cep(mais comum);localidade(mais comum)
# Posição de cada número = média das coordenadas dos endereços com aquele número. Grava município a município (pouca memória);
# se um município reaparecer, avisa (as linhas repetidas se juntam depois no banco).
import sys, csv, collections
rm = {l.split('|')[0] for l in open(sys.argv[1]) if l.strip()}
r = csv.reader(sys.stdin, delimiter=';'); cab = next(r); ix = {c: i for i, c in enumerate(cab)}
I = [ix[k] for k in ('COD_MUNICIPIO', 'NOM_TIPO_SEGLOGR', 'NOM_TITULO_SEGLOGR', 'NOM_SEGLOGR', 'NUM_ENDERECO', 'CEP', 'DSC_LOCALIDADE', 'LATITUDE', 'LONGITUDE')]
w = csv.writer(open('ruas.csv', 'w'), delimiter=';')
vistos = set(); atual = None; ruas = {}; n_ruas = n_num = 0
def gravar(m):
    global n_ruas, n_num
    for lg, (nums, ceps, locs) in ruas.items():
        ks = sorted(nums)
        w.writerow([m, lg, '{' + ','.join(map(str, ks)) + '}',
                    '{' + ','.join(f'{nums[k][1] / nums[k][2]:.6f}' for k in ks) + '}',
                    '{' + ','.join(f'{nums[k][0] / nums[k][2]:.6f}' for k in ks) + '}',
                    ceps.most_common(1)[0][0] if ceps else '', locs.most_common(1)[0][0] if locs else ''])
        n_ruas += 1; n_num += len(ks)
for row in r:
    m, tp, ti, nm, num, cep, loc, la, lo = (row[i] for i in I)
    if m in rm: continue
    if m != atual:
        if atual is not None: gravar(atual)
        if m in vistos: print('município reapareceu:', m, file=sys.stderr)
        vistos.add(m); atual = m; ruas = {}
    if not num.isdigit() or int(num) == 0 or not nm: continue
    try: la = float(la); lo = float(lo)
    except ValueError: continue
    lg = ' '.join(x for x in (tp, ti, nm) if x).strip().upper()
    e = ruas.get(lg)
    if e is None: e = ruas[lg] = [{}, collections.Counter(), collections.Counter()]
    k = int(num); a = e[0].get(k)
    if a is None: e[0][k] = [la, lo, 1]
    else: a[0] += la; a[1] += lo; a[2] += 1
    if cep: e[1][cep] += 1
    if loc: e[2][loc] += 1
if atual is not None: gravar(atual)
print(n_ruas, 'ruas;', n_num, 'números;', len(vistos), 'municípios', file=sys.stderr)
