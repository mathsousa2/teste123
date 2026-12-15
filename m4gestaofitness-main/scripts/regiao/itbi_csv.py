# ITBI SP (guias pagas): todas as abas mensais -> um CSV com os campos usados no estudo de ponto.
import openpyxl, csv, sys, re
saida = sys.argv[1]
with open(saida, "w", newline="") as fh:
  w = csv.writer(fh)
  w.writerow(["sql","natureza","valor","data","valor_venal_ref","proporcao","area_construida","area_terreno","fracao","uso","desc_uso","padrao","acc","cep"])
  for arq in sys.argv[2:]:
    wb = openpyxl.load_workbook(arq, read_only=True)
    for ws in wb.worksheets:
      if not re.match(r"^[A-Z]{3}-\d{4}$", ws.title.strip()): continue
      it = ws.iter_rows(values_only=True)
      cols = [0, 7, 8, 9, 10, 11, 22, 19, 21, 23, 24, 25, 27, 6]  # mesma ordem em 2024 (sem cabeçalho), 2025 e 2026
      n = 0
      for r in it:
        if r[0] is None or isinstance(r[0], str): continue
        v = [r[i] if i < len(r) else None for i in cols]
        v[0] = f"{int(v[0]):011d}"
        if hasattr(v[3], "date"): v[3] = v[3].date().isoformat()
        w.writerow(v); n += 1
      print(arq, ws.title, n, flush=True)
