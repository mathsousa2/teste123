# Entradas por dia útil por estação do Metrô (mediana dos últimos 12 meses de dados) a partir do pacote metrosp (CRAN).
# Uso: python -I metro.py <pasta metrosp/data> <saída.csv>
import pyreadr, pandas as pd, sys
d = list(pyreadr.read_r(f'{sys.argv[1]}/station_entries_daily.rda').values())[0]
d['date'] = pd.to_datetime(d['date']); fim = d['date'].max()
r = d[(d['date'] > fim - pd.Timedelta(days=365)) & (d['date'].dt.day_of_week < 5)]
r.groupby('station_name')['value'].median().round().to_csv(sys.argv[2], sep=';', header=['entradas_du'])
print(fim.date(), r['station_name'].nunique(), 'estações')
