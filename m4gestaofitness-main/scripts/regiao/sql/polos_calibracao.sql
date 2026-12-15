-- Calibração dos Polos de fluxo com os check-ins de set/2026 de 71 unidades Gaviões da Grande SP (correlação de Pearson).
insert into public.regiao_referencia (chave, valor, descricao) values
  ('polo_r_terminal_800', 0.41, 'Polos: terminal de ônibus a até 800 m × check-ins (71 unidades Gaviões, set/2026; só 5 com terminal)'),
  ('polo_r_estacao_porta', 0.31, 'Polos: estação de metrô/trem a até 300 m × check-ins'),
  ('polo_r_entradas_800', 0.28, 'Polos: entradas/dia das estações a até 800 m (log) × check-ins'),
  ('polo_r_estacao_800', 0.16, 'Polos: estação a até 800 m × check-ins'),
  ('polo_r_onibus', 0.19, 'Polos: ônibus/hora no pico × check-ins (50 unidades da capital)'),
  ('polo_r_shopping', 0.02, 'Polos: shopping a até 800 m × check-ins'),
  ('polo_r_faculdade', -0.03, 'Polos: faculdade a até 800 m × check-ins'),
  ('polo_r_hospital', 0.10, 'Polos: hospital a até 800 m × check-ins'),
  ('polo_r_hipermercado', 0.03, 'Polos: hipermercado a até 800 m × check-ins'),
  ('polo_r_empregos_800', 0.12, 'Polos: empregos formais a até 800 m (log) × check-ins')
on conflict (chave) do update set valor = excluded.valor, descricao = excluded.descricao;
