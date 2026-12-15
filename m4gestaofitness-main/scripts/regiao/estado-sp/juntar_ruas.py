# Junta as linhas de ruas.csv (ordenado por município+logradouro) numa linha por rua: números ordenados, posição média por número,
# CEP e localidade mais comuns (contados por número). stdin → ruas_final.csv
import sys, csv, collections
w = csv.writer(open('ruas_final.csv', 'w'), delimiter=';')
chave = None; nums = {}; ceps = collections.Counter(); locs = collections.Counter(); n = 0; tot = 0
def gravar():
    global n, tot
    ks = sorted(nums)
    w.writerow([chave[0], chave[1], '{' + ','.join(map(str, ks)) + '}',
                '{' + ','.join(f'{sum(x[0] for x in nums[k]) / len(nums[k]):.6f}' for k in ks) + '}',
                '{' + ','.join(f'{sum(x[1] for x in nums[k]) / len(nums[k]):.6f}' for k in ks) + '}',
                ceps.most_common(1)[0][0] if ceps else '', locs.most_common(1)[0][0] if locs else ''])
    n += 1; tot += len(ks)
for m, lg, ns, los, las, cep, loc in csv.reader(sys.stdin, delimiter=';'):
    k = (m, lg)
    if k != chave:
        if chave: gravar()
        chave = k; nums = {}; ceps = collections.Counter(); locs = collections.Counter()
    ns = ns.strip('{}').split(','); los = los.strip('{}').split(','); las = las.strip('{}').split(',')
    for a, b, c in zip(ns, los, las): nums.setdefault(int(a), []).append((float(b), float(c)))
    ceps[cep] += len(ns); locs[loc] += len(ns)
if chave: gravar()
print(n, 'ruas;', tot, 'números', file=sys.stderr)
