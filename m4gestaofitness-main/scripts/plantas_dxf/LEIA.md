# Plantas do Zelo a partir do DXF executivo (11/12/2026)

Usados nas migrações 0233 (Rio das Pedras) e 0234 (Aricanduva). Rodar com ezdxf (venv próprio, `python -I`).

1. `extrai.py <prancha.dxf> saida.json` — traços por grupo (A-WALL, A-WALL-PATT, escadas, A-DOOR, A-GLAZ-CURT, P-SANR-FIXT) em metros.
2. `depois_rdp.py` / `depois_ari.py saida.json depois.json` — leva ao quadro do Zelo (decímetros, y para baixo), por andar.
3. `preenche_ari.py` — paredes só de contorno viram polígonos cheios (Aricanduva).
4. O misto de Aricanduva (regiões vestiários + escada de entrada) está descrito no cabeçalho da 0234.

Q-SPCQ nestas pranchas são máquinas, não elevador: fica de fora.
