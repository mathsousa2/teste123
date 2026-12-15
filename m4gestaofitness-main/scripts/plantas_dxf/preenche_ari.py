# Paredes desenhadas só como contorno (dois traços paralelos a ≤35 cm) viram polígonos cheios. Gustavo 11/12:
# «deixe tudo preto essa parede próxima ao vestiário».
import json
d=json.load(open(__import__("sys").argv[1])); S=[s for s in d["segs"]["parede"] if s[0]!="poly"]
dep=json.load(open(__import__("sys").argv[2]))
AND={"terreo":dict(x0=6.052,xa=5.5,xb=22.0),"mezanino":dict(x0=25.454,xa=24.9,xb=41.2)}
Y0=6.307; E=0.004
for nome,a in AND.items():
    T=lambda x,y:(round((x-a["x0"])*10,1), round((Y0-y)*10,1))
    L=[s for s in S if a["xa"]<=min(s[0],s[2]) and max(s[0],s[2])<=a["xb"] and -31<=min(s[1],s[3]) and max(s[1],s[3])<=7.5]
    H=[(min(s[0],s[2]),max(s[0],s[2]),s[1]) for s in L if abs(s[1]-s[3])<E]
    V=[(min(s[1],s[3]),max(s[1],s[3]),s[0]) for s in L if abs(s[0]-s[2])<E]
    polys=[]
    for grupo,hor in ((H,True),(V,False)):
        for i,(a0,a1,c) in enumerate(grupo):
            for b0,b1,c2 in grupo[i+1:]:
                g=abs(c-c2)
                if not (0.06<=g<=0.35): continue
                o0,o1=max(a0,b0),min(a1,b1)
                if o1-o0<0.25: continue
                lo,hi=min(c,c2),max(c,c2)
                pts=[(o0,lo),(o1,lo),(o1,hi),(o0,hi)] if hor else [(lo,o0),(hi,o0),(hi,o1),(lo,o1)]
                polys.append("M"+"L".join("%s %s"%T(*p) for p in pts)+"Z")
    dep[nome]["cheia"]+= "".join(polys)
    print(nome,len(polys))
open(__import__("sys").argv[3],"w").write(json.dumps(dep,ensure_ascii=False))
