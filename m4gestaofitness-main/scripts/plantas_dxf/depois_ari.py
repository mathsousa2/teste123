# Aricanduva 0303: térreo à esquerda, mezanino à direita; metros, y para cima -> decímetros do Zelo, y para baixo.
import json,sys
d=json.load(open(sys.argv[1])); S=d["segs"]
AND={"terreo":dict(x0=6.052,xa=5.5,xb=22.0),"mezanino":dict(x0=25.454,xa=24.9,xb=41.2)}
Y0=6.307
out={}
for nome,a in AND.items():
    T=lambda x,y:(round((x-a["x0"])*10,1), round((Y0-y)*10,1))
    ok=lambda x,y:a["xa"]<=x<=a["xb"] and -31<=y<=7.5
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
