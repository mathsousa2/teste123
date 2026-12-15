# DXF (metros, y para cima) -> quadro do Zelo (decímetros, y para baixo), mesma origem da planta atual.
import json,sys
d=json.load(open(sys.argv[1])); S=d["segs"]
AND={"subsolo":dict(cond=lambda x:x<46, x0=2.0, ox=14, y0=3.9, oy=15),
     "terreo":dict(cond=lambda x:x>=46, x0=51.3, ox=14, y0=3.9, oy=13.5)}
out={}
for nome,a in AND.items():
    T=lambda x,y:(round(a["ox"]+(x-a["x0"])*10,1), round(a["oy"]+(a["y0"]-y)*10,1))
    ok=lambda x,y:a["cond"](x) and y<6
    r={}
    for g in ("parede","escada","porta","vidro","sanit"):
        p=[]
        for s in S[g]:
            if s[0]=="poly":
                pts=[q for q in s[1] if ok(*q)]
                if len(pts)>1: p.append("M"+"L".join("%s %s"%T(*q) for q in pts))
            elif ok(s[0],s[1]) and ok(s[2],s[3]):
                p.append("M%s %sL%s %s"%(T(s[0],s[1])+T(s[2],s[3])))
        r[g]="".join(p)
    r["cheia"]="".join("M"+"L".join("%s %s"%T(*q) for q in s[1])+"Z" for s in S["parede_cheia"] if all(ok(*q) for q in s[1]))
    r["textos"]=[[*T(x,y),t] for x,y,t in d["textos"] if ok(x,y)]
    out[nome]=r
    print(nome,{k:len(v) for k,v in r.items()},file=sys.stderr)
open(sys.argv[2],"w").write(json.dumps(out,ensure_ascii=False))
