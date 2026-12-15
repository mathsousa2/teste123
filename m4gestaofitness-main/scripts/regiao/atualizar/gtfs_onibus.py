# Ônibus por hora em DIA ÚTIL, por parada e por linha+sentido (GTFS SPTrans: frequencies.txt por faixa de horário).
# Saída onibus.csv: stop_id;nome;lat;lon;linha;sentido;h0..h23 (ônibus/hora, horário em que passam NA PARADA:
# a faixa de frequência é deslocada pelo tempo da viagem até a parada, tirado do stop_times).
import csv, sys, collections, os
d = sys.argv[1]
def rd(n): return csv.DictReader(open(os.path.join(d, n), encoding='utf-8-sig'))
def sec(t): h, m, s = t.split(':'); return int(h) * 3600 + int(m) * 60 + int(s)
util = {r['service_id'] for r in rd('calendar.txt') if r['wednesday'] == '1'}
trips = {r['trip_id']: (r['route_id'], r['direction_id']) for r in rd('trips.txt') if r['service_id'] in util}
freq = collections.defaultdict(list)
for r in rd('frequencies.txt'):
    if r['trip_id'] in trips: freq[r['trip_id']].append((sec(r['start_time']), sec(r['end_time']), int(r['headway_secs'])))
desl = collections.defaultdict(dict); t0 = {}
for r in rd('stop_times.txt'):
    t = r['trip_id']
    if t not in trips or not r['arrival_time']: continue
    s = sec(r['arrival_time']); t0.setdefault(t, s); t0[t] = min(t0[t], s)
    desl[t][r['stop_id']] = s
paradas = {r['stop_id']: (r['stop_name'], r['stop_lat'], r['stop_lon']) for r in rd('stops.txt')}
acc = collections.defaultdict(lambda: [0.0] * 24)
for t, st in desl.items():
    linha, sent = trips[t]
    for stop, s in st.items():
        off = s - t0[t]
        for a, b, hw in freq.get(t, []):
            x = a + off
            while x < b + off:  # cada partida da faixa, no horário em que chega à parada
                acc[(stop, linha, sent)][(x // 3600) % 24] += 1; x += hw
w = csv.writer(open('onibus.csv', 'w'), delimiter=';')
for (stop, linha, sent), h in acc.items():
    n, la, lo = paradas[stop]; w.writerow([stop, n, la, lo, linha, sent] + [round(v) for v in h])
print(len(acc), 'parada×linha;', len({k[0] for k in acc}), 'paradas;', len({k[1] for k in acc}), 'linhas', file=sys.stderr)
