# Pedidos de alvará de edificação NOVA residencial (Aprova Digital, Prefeitura de SP) → projetos_residenciais.csv
# (setor;quadra;lote;tipo;unidades;data). Tira lotes com certificado de conclusão (já ficou pronto) e repetições.
# Uso: python -I projetos.py <pasta com os extratos .csv/.xlsx> <saída.csv>
import pandas as pd, unicodedata, re, io, sys, glob, os
pasta, saida = sys.argv[1], sys.argv[2]
def norm(s): return unicodedata.normalize('NFKD', str(s)).encode('ascii', 'ignore').decode().lower()
def ler(f):
    if f.endswith('.xlsx'): return pd.read_excel(f, dtype=str)
    raw = open(f, 'rb').read()
    try: t = raw.decode('utf-8-sig')
    except UnicodeDecodeError: t = raw.decode('latin1')
    return pd.read_csv(io.StringIO(t), sep=';', dtype=str)
rows, conc = [], set()
for f in sorted(glob.glob(os.path.join(pasta, 'ad_*'))):
    d = ler(f)
    d.columns = [norm(c).replace('﻿', '').strip(';').replace('sql_incra', 'sql') for c in d.columns]
    dc = [c for c in d.columns if c.startswith('data_autua')][0]
    for _, r in d.iterrows():
        a = norm(r['assunto']); s = re.sub(r'[^0-9]', '', str(r['sql']).split('|')[0])[:10]
        if 'certificado de conclus' in a: conc.add(s); continue
        if 'edificacao nova' not in a or not ('aprovacao e execucao' in a or 'aprovacao de edificacao' in a): continue
        u = re.sub(r'[^0-9]', '', str(r.get('unidades_residenciais', '')).split('|')[0]); u = int(u) if u else 0
        if u <= 0 or u > 2500 or len(s) < 10: continue  # >2.500 unidades num lote = campo digitado errado na origem
        rows.append((s[:3], s[3:6], s[6:10], 'his' if ('his' in a and 'exceto' not in a) else 'mercado', u, str(r[dc])[:10]))
p = pd.DataFrame(rows, columns=['setor', 'quadra', 'lote', 'tipo', 'unidades', 'data'])
p['k'] = p.setor + p.quadra + p.lote
p = p[~p.k.isin(conc)].sort_values('data').drop_duplicates('k', keep='last').drop(columns='k')
p.to_csv(saida, sep=';', index=False); print(len(p), 'projetos')
