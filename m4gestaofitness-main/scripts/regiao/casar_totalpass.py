# Casa o diretório TotalPass (totalpass_sp.csv) com as unidades das redes em regiao_concorrente (banco local).
# Uso: python3 -I casar_totalpass.py ~/Downloads/estudo-ponto-bases/concorrencia/agregadores/totalpass_sp.csv <saida>_chave.csv  (depois: carregar_concorrencia.py e atualizar/concorrencia.sh)
# Regra: mesma rede pelo nome (token) + ≤ 200 m. Só «aceita» sai daqui; quem não casa fica «não sei» até o diretório inteiro estar lido.
import csv, math, os, re, subprocess, sys, unicodedata, collections
# banco de onde ler as unidades das redes: local (padrão) ou o da produção (coletor no Fly: CASAR_DB_URL; nunca impresso)
UFS_LIDAS = {u.strip().lower() for u in os.environ.get('CASAR_UFS', 'sp').split(',') if u.strip()}  # diretórios lidos inteiros
PSQL = ['psql', os.environ['CASAR_DB_URL']] if os.environ.get('CASAR_DB_URL') else ['psql', '-h', 'localhost', '-d', 'regiao']
ARQ = sys.argv[1]; SAIDA = sys.argv[2]
def n(s): return unicodedata.normalize('NFKD', s or '').encode('ascii','ignore').decode().lower()
TOK = {'Smart Fit': r'smart ?fit', 'BlueFit': r'blue ?fit', 'Panobianco': r'panobianco', 'SkyFit': r'sky ?fit', 'Selfit': r'selfit',
       'Ultra Academia': r'\bultra\b', 'Allp Fit': r'allp', 'Pratique Fitness': r'pratique', 'Bodytech': r'body ?tech', 'Bio Ritmo': r'bio ?ritmo',
       'Nation': r'\bnation\b', 'GreenLife': r'green ?life', 'The Simple Gym': r'simple gym', 'Silva Gym': r'silva gym', 'Les Cinq Gym': r'cinq',
       'Evolve': r'evolve', 'IronBerg': r'iron ?berg', 'CTRC': r'ctrc', 'Gaviões': r'gavi[oõ]es'}
tp = [r for r in csv.DictReader(open(ARQ), delimiter='|') if r['lat']]
out = subprocess.run(PSQL + ['-AtF','|','-c',
  "select rede, unidade, coalesce(cidade,''), st_y(geom), st_x(geom), coalesce(uf,'') from regiao_concorrente where geom is not null and rede <> 'independente' and status <> 'saiu'"], capture_output=True, text=True, check=True).stdout
def dist(a,b,c,d):
    x=math.radians(d-b)*math.cos(math.radians((a+c)/2)); y=math.radians(c-a); return 6371000*math.hypot(x,y)
porrede = collections.defaultdict(list)
for t in tp:
    for rede, tok in TOK.items():
        if re.search(tok, n(t['nome'])): porrede[rede].append(t)
STOP = set('gavioes academia academias unidade fit smart sky skyfit bluefit panobianco selfit ultra bodytech bio ritmo nation iron ironberg ctrc silva gym the simple green life greenlife evolve pratique fitness allp shopping sp sao de da do das dos e av rua'.split())
def toks(s): return {t for t in re.findall(r'[a-z0-9]+', n(s)) if len(t) >= 4 and t not in STOP}
unids = []
for l in out.splitlines():
    rede, un, cid, lat, lon, uf = l.split('|')
    rk = next((k for k in TOK if n(k) in n(rede) or n(rede) in n(k)), None)
    unids.append((rede, un, cid, float(lat), float(lon), rk, uf))
# pares candidatos: (prioridade, distância, unidade, academia TP). Nome em comum vale até 1,5 km; sem nome, só até 120 m.
pares = []
for i, (rede, un, cid, lat, lon, rk, _uf) in enumerate(unids):
    tu = toks(un) | toks(cid)
    for j, t in enumerate(porrede.get(rk, [])):
        d = dist(lat, lon, float(t['lat']), float(t['lon']))
        if d > 1500: continue
        nome = bool(tu & toks(t['nome']))
        if nome or d <= 120: pares.append((0 if nome else 1, d, i, id(t), t))
        elif d <= 400: pares.append((2, d, i, id(t), t))
pares.sort(key=lambda p: (p[0], p[1]))
usou_u, usou_t, linhas, cont = set(), set(), [], collections.Counter()
for pr, d, i, tid, t in pares:
    if i in usou_u or tid in usou_t: continue
    rede, un, cid = unids[i][:3]
    st = 'aceita' if pr < 2 else 'duvida'
    if st == 'duvida' and i in usou_u: continue
    usou_u.add(i)
    if st == 'aceita': usou_t.add(tid)
    linhas.append([rede, un, cid, st, t['plano_minimo'] if st == 'aceita' else '', t['url'], f"{t['nome']} a {round(d)} m" + ('' if pr == 0 else ' (sem nome em comum)')])
    cont[rede, st] += 1
# 2º passe: academia de rede do diretório que não casou pela distância (ponto no mapa errado de um dos lados)
# casa por CEP igual, rua + número iguais, ou nome distintivo + mesma cidade — sempre com unidade da mesma rede ainda livre.
GEN = STOP | set('grande vila jardim jd centro parque park santa santo sul norte leste oeste nova novo city mall plaza unidade academia'.split())
def toks2(s): return {t for t in re.findall(r'[a-z0-9]+', n(s)) if len(t) >= 4 and t not in GEN}
def rua_num(s):
    m = re.search(r'([a-z ]{4,}?)\s*,?\s*(\d{1,5})\b', n(s)); return (m.group(1).split()[-1], m.group(2)) if m else None
todas = subprocess.run(PSQL + ['-AtF','|','-c',
  "select rede, unidade, coalesce(cidade,''), coalesce(endereco,''), coalesce(cep,''), coalesce(uf,'') from regiao_concorrente where rede <> 'independente' and status <> 'saiu'"], capture_output=True, text=True, check=True).stdout
casadas = {(l[0], l[1], l[2]) for l in linhas if l[3] == 'aceita'}
urls = {l[5] for l in linhas if l[3] == 'aceita'}
extra = []
semgeo = [t for t in csv.DictReader(open(ARQ), delimiter='|') if not t['lat']]
for t in [t for v in porrede.values() for t in v] + [t for t in csv.DictReader(open(ARQ), delimiter='|') if not t['lat']]:
    if t['url'] in urls: continue
    rk = next((k for k, tok in TOK.items() if re.search(tok, n(t['nome']))), None)
    if not rk: continue
    cep = re.sub(r'\D', '', t['cep'] or ''); rn = rua_num(t['endereco'])
    livres = [l.split('|') for l in todas.splitlines()]
    livres = [u for u in livres if (u[0], u[1], u[2]) not in casadas and (n(rk) in n(u[0]) or n(u[0]) in n(rk)) and n(u[5]) in UFS_LIDAS]
    cidade = lambda c: re.sub(r'[^a-z]', '', n(c))
    mesma = lambda a, b: bool(cidade(a)) and bool(cidade(b)) and (cidade(a) in cidade(b) or cidade(b) in cidade(a))  # «Sorocaba/Votorantim» × «Votorantim»
    testes = [('CEP', lambda u: len(cep) == 8 and re.sub(r'\D', '', u[4]) == cep),
              ('rua e número', lambda u: rn is not None and rua_num(u[3]) == rn),
              ('única da rede na cidade', lambda u: sum(mesma(v[2], t['cidade']) for v in livres) == 1 and mesma(u[2], t['cidade'])
                   and sum(1 for x in porrede.get(rk, []) + semgeo if x['url'] not in urls and mesma(x['cidade'], t['cidade'])) == 1),
              ('nome e cidade', lambda u: bool((toks2(t['nome']) - toks2(t['cidade'])) & toks2(u[1])) and mesma(u[2], t['cidade']))]
    for como, ok in testes:
        u = next((u for u in livres if ok(u)), None)
        if u:
            rede, un, cid = u[0], u[1], u[2]
            linhas.append([rede, un, cid, 'aceita', t['plano_minimo'], t['url'], f"{t['nome']} (mesmo {como})"]); cont[rede, 'aceita 2º passe'] += 1
            casadas.add((rede, un, cid)); urls.add(t['url']); break
# unidades de SP sem academia correspondente no diretório (lista de SP inteira lida): só anotação, continua «não sei»
for i, u in enumerate(unids):
    if i not in usou_u and n(u[6]) in UFS_LIDAS and (u[0], u[1], u[2]) not in casadas:
        viz = [t for t in porrede.get(u[5], []) if dist(u[3], u[4], float(t['lat']), float(t['lon'])) <= 60]
        if viz:  # a mesma rede no mesmo lugar com outro nome (ex.: «Vila Mariana 2») → dúvida, nunca «não aceita»
            linhas.append([u[0], u[1], u[2], 'duvida', '', viz[0]['url'], f"{viz[0]['nome']} no mesmo lugar (já casada com outra unidade)"]); cont[u[0], 'dúvida'] += 1
        else:
            linhas.append([u[0], u[1], u[2], 'nao_encontrada', '', '', '']); cont[u[0], 'fora do diretório'] += 1
with open(SAIDA, 'w', newline='') as f:
    w = csv.writer(f, delimiter='|'); w.writerow(['rede','unidade','cidade','status','plano','url','obs']); w.writerows(linhas)
for k, v in sorted(cont.items()): print(*k, v)
print('diretório lido:', len(tp), 'academias com endereço; por rede:', {k: len(v) for k, v in porrede.items()})
