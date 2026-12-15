# Monta empresas.csv (formato do carregador scripts/regiao/carregar_estado_sp.sh) com os estabelecimentos ATIVOS sem MEI do estado de SP
# fora da Grande SP (est?.csv + emp?.csv da Receita, edição 2026-11), localizados:
#   'endereco' = número na mesma rua do CNEFE compacto (ruas_final.csv), exato ou o vizinho mais perto até 40 números de distância;
#   'cep'      = centróide do CEP no CNEFE (cep.csv);  vazio = sem posição.
# Rua comparada normalizada como regiao_normaliza_logradouro (abreviações por extenso, sem o tipo).
import csv, re, sys, unicodedata, bisect, collections

def sem_acento(t): return unicodedata.normalize('NFKD', t).encode('ascii', 'ignore').decode()
ABREV = [('nsra', 'nossa senhora'), ('n s', 'nossa senhora'), ('dep', 'deputado'), ('dr', 'doutor'), ('prof', 'professor'), ('gal', 'general'),
         ('cel', 'coronel'), ('eng', 'engenheiro'), ('pde', 'padre'), ('sta', 'santa'), ('sto', 'santo'), ('pres', 'presidente'),
         ('mal', 'marechal'), ('gov', 'governador'), ('brig', 'brigadeiro'), ('sen', 'senador')]
TIPO = re.compile(r'^\s*(rua|r|avenida|av|alameda|al|travessa|tv|praca|pc|pca|estrada|estr|est|largo|lgo|viela|vl|rodovia|rod|passagem|pass|viaduto|vd)\s+')
def norm(t):
    s = ' ' + re.sub(r'[,.\-]', ' ', sem_acento(t or '').lower()) + ' '
    for a, b in ABREV: s = s.replace(f' {a} ', f' {b} ')
    return re.sub(r'\s+', ' ', TIPO.sub('', s.strip())).strip()
def nome_mun(t): return re.sub(r'[^a-z ]', '', sem_acento(t).lower().replace('-', ' ')).strip()

# município Receita → IBGE (pelo nome, só SP)
ibge = {}
for l in open(sys.argv[1]):
    c, n = l.rstrip('\n').split('|'); ibge[nome_mun(n)] = c
receita = {}
for c, n in csv.reader(open('../cnpj/municipios.csv', encoding='utf-8', errors='replace'), delimiter=';'):
    receita.setdefault(c, []).append(nome_mun(n))
cnae = {c: d for c, d in csv.reader(open('../cnpj/cnaes.csv', encoding='utf-8', errors='replace'), delimiter=';')}
basicos = {l.strip() for l in open('basicos.txt')}
emp = {}
for i in range(10):
    for row in csv.reader(open(f'emp{i}.csv', encoding='utf-8', errors='replace'), delimiter=';'):
        emp[row[0]] = (row[1], row[4], row[5])  # razão social, capital social, porte

# 1ª passada: estabelecimentos guardados e as ruas que interessam
ests = []; chaves = set(); mun_falta = collections.Counter()
for i in range(10):
    for r in csv.reader(open(f'est{i}.csv', encoding='utf-8', errors='replace'), delimiter=';'):
        if r[0] not in basicos: continue
        cods = [ibge.get(n) for n in receita.get(r[20], [])]; cod = next((c for c in cods if c), None)
        if not cod: mun_falta[r[20]] += 1; continue
        k = (cod, norm(r[13] + ' ' + r[14]))
        ests.append((r, cod, k)); chaves.add(k)
print(len(ests), 'estabelecimentos;', sum(mun_falta.values()), 'sem município:', mun_falta.most_common(5), file=sys.stderr)

ruas = {}
for m, lg, ns, los, las, cep, loc in csv.reader(open('ruas_final.csv'), delimiter=';'):
    k = (m, norm(lg))
    if k not in chaves: continue
    ns = list(map(int, ns.strip('{}').split(','))); los = los.strip('{}').split(','); las = las.strip('{}').split(',')
    a = ruas.get(k)
    if a is None: ruas[k] = (ns, los, las)
    else:  # dois logradouros que normalizam igual: junta e reordena
        z = sorted(zip(a[0] + ns, a[1] + los, a[2] + las)); ruas[k] = ([x[0] for x in z], [x[1] for x in z], [x[2] for x in z])
ceps = {c: (lo, la) for c, m, n, la, lo in csv.reader(open('cep.csv'), delimiter=';')}

w = csv.writer(open('empresas.csv', 'w'), delimiter=';'); por = collections.Counter()
for r, cod, k in ests:
    lo = la = ''; como = ''
    num = int(r[15]) if r[15].isdigit() else None
    rua = ruas.get(k)
    if rua and num:
        j = bisect.bisect_left(rua[0], num); melhores = [x for x in (j - 1, j) if 0 <= x < len(rua[0])]
        b = min(melhores, key=lambda x: abs(rua[0][x] - num))
        if abs(rua[0][b] - num) <= 40: lo, la, como = rua[1][b], rua[2][b], 'endereco'
    if not como and r[18] in ceps: (lo, la), como = ceps[r[18]], 'cep'
    por[como or 'sem'] += 1
    rs, cap, porte = emp.get(r[0], ('', '', ''))
    ab = r[10]; ab = f'{ab[:4]}-{ab[4:6]}-{ab[6:]}' if len(ab) == 8 and ab != '00000000' else ''
    w.writerow([r[0] + r[1] + r[2], r[4].strip(), r[11], cnae.get(r[11], ''), 't' if r[3] == '1' else 'f', ab, porte,
                cap.replace(',', '.') if cap else '', r[18], lo, la, como, r[0], rs.strip(), cod])
print(dict(por), file=sys.stderr)
