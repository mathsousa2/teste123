# Lê a planta de layout e escreve, por pavimento, os traços em decímetros (y para baixo) como JSON.
import sys, json, time, math
import ezdxf
from ezdxf import path as P
t=time.time()
doc=ezdxf.readfile(sys.argv[1]); msp=doc.modelspace()
print("lido em", round(time.time()-t), "s", file=sys.stderr)
CAM={"parede":{"A-WALL"},"parede_cheia":{"A-WALL-PATT"},"escada":{"S-STRS","S-STRS-MBND","MG - ESCADA"},"porta":{"A-DOOR"},"vidro":{"A-GLAZ-CURT"},"sanit":{"P-SANR-FIXT"},"elev":{"Q-SPCQ"}}
def grupo(l):
    for k,v in CAM.items():
        if l in v: return k
    return None
segs={k:[] for k in CAM}; textos=[]
def add_path(g,p):
    try: pts=list(p.flattening(0.02))
    except Exception: return
    for a,b in zip(pts,pts[1:]): segs[g].append((a.x,a.y,b.x,b.y))
def trata(e,g):
    tp=e.dxftype()
    if tp=="HATCH":
        for bp in P.from_hatch(e): 
            pts=[(v.x,v.y) for v in bp.flattening(0.02)]
            segs[g].append(("poly",pts))
        return
    if tp=="INSERT":
        for v in e.virtual_entities():
            gg=grupo(v.dxf.layer) if v.dxf.layer!="0" else g
            trata(v,gg or g)
        return
    try: add_path(g,P.make_path(e))
    except Exception: pass
for e in msp:
    l=e.dxf.layer
    if e.dxftype()=="MTEXT" and l=="A-AREA-IDEN":
        textos.append((e.dxf.insert[0],e.dxf.insert[1],e.plain_text()))
        continue
    g=grupo(l)
    if g: trata(e,g)
json.dump({"segs":segs,"textos":textos},open(sys.argv[2],"w"))
print({k:len(v) for k,v in segs.items()}, file=sys.stderr)
