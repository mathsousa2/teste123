#!/usr/bin/env python3
"""INDICE em camadas: M4/INDICE.md (entrada curta) + M4/indice/registros-AAAA-MM.md + M4/indice/referencias.md + M4/indice/vivos.md.
Lê o INDICE.md atual (uma camada só) e reparte. Asserções: nada some, todo arquivo do disco indexado, zero órfão."""
import re, os, glob, json, sys
M4='/Users/gustavomedeiros/Downloads/m4-repo/M4'
atual=open(f'{M4}/INDICE.md',encoding='utf-8').read()
def secao(rx):
    m=re.search(r'^## '+rx+r'[^\n]*\n(.*?)(?=^## |\Z)', atual, re.M|re.S); return m.group(1).strip()
aberto=secao(r'O que está aberto'); por_dia=secao(r'Por dia'); refs=secao(r'Referências'); vivos=secao(r'Documentos vivos'); corr=secao(r'🔴 Correções')
LINHA=re.compile(r'^- .*?\[\[([^\]|]+)\]\] — .*$', re.M)
# registros por dia
dias=[]  # (chave dd/mm, resumo, [linhas])
for bloco in re.split(r'^(?=### )', por_dia, flags=re.M):
    m=re.match(r'### (\d\d/\d\d) — (.+?)\n(.*)', bloco, re.S)
    if not m: continue
    linhas=[l for l in m.group(3).strip().splitlines() if l.startswith('- ')]
    dias.append((m.group(1), m.group(2).strip(), linhas))
reg=[LINHA.match(l).group(1) for d in dias for l in d[2]]
disco=set(os.path.basename(f)[:-3] for f in glob.glob(f'{M4}/log/*.md'))
assert set(reg)==disco, f'log x índice: faltam {sorted(disco-set(reg))[:5]} sobram {sorted(set(reg)-disco)[:5]}'
# referencias por grupo
grupos=[]
intro_refs=refs.split('\n### ')[0].strip()
for bloco in re.split(r'^(?=### )', refs, flags=re.M):
    m=re.match(r'### (\d+)\. (.+?) — (\d+)\n(.*)', bloco, re.S)
    if not m: continue
    linhas=[l for l in m.group(4).strip().splitlines() if l.startswith('- ')]
    assert len(linhas)==int(m.group(3)), (m.group(2), len(linhas), m.group(3))
    grupos.append((int(m.group(1)), m.group(2).strip(), linhas))
ref=[LINHA.match(l).group(1) for g in grupos for l in g[2]]
disco_ref=set(os.path.basename(f)[:-3] for f in glob.glob(f'{M4}/referencia/*.md'))
novos_ref=sorted(disco_ref-set(ref))
EXTRA_REF={'CLAUDE_2026-09-14_antes_do_emagrecimento': (9, '- ⭐ [[CLAUDE_2026-09-14_antes_do_emagrecimento]] — **o CLAUDE.md inteiro como era antes de 14/09: 830 linhas, ~17 mil tokens em toda sessão**, contra o teto de 200 da documentação oficial. A história de cada regra vive aqui; as regras vivem no `CLAUDE.md` (167 linhas) e em `.claude/rules/` por área. *(método)*')}
for a in novos_ref:
    assert a in EXTRA_REF, f'referência nova sem linha no índice: {a}'
    gi,linha=EXTRA_REF[a]; [g for g in grupos if g[0]==gi][0][2].append(linha)
ref=[LINHA.match(l).group(1) for g in grupos for l in g[2]]
assert set(ref)==disco_ref, 'referencia x índice'
n_vivos=len(re.findall(r'\[\[', vivos))
# --- subíndice de registros por mês
por_mes={}
for k,res,linhas in dias:
    mes='2026-'+k[3:5]; por_mes.setdefault(mes,[]).append((k,res,linhas))
for mes,ds in por_mes.items():
    out=[f'---\ntipo: indice\nmes: {mes}\n---\n\n# Registros de {mes[5:]}/{mes[:4]} — o achado de cada um\n\n> Camada 2 do índice. A entrada é [[INDICE]]; aqui está o gancho completo de cada registro, do dia mais recente ao mais antigo. Linha marcada *(superado)* descreve um mundo que acabou (Lovable Cloud/Lovable construtora, 08/09); *(método)* vale sempre.\n']
    for k,res,linhas in ds:
        out.append(f'## {k}\n\n{res}\n\n'+'\n'.join(linhas)+'\n')
    open(f'{M4}/indice/registros-{mes}.md','w',encoding='utf-8').write('\n'.join(out))
# --- subíndice de referências
out=['---\ntipo: indice\n---\n\n# Referências — o que o Projeto guardava fora da fila dos registros\n\n> Camada 2 do índice. A entrada é [[INDICE]]. '+intro_refs.replace('\n',' ')+'\n']
for gi,tit,linhas in grupos:
    out.append(f'## {gi}. {tit}\n\n'+'\n'.join(linhas)+'\n')
open(f'{M4}/indice/referencias.md','w',encoding='utf-8').write('\n'.join(out))
# --- subíndice de vivos
open(f'{M4}/indice/vivos.md','w',encoding='utf-8').write('---\ntipo: indice\n---\n\n# Documentos vivos — fora da fila dos registros\n\n> Camada 2 do índice. A entrada é [[INDICE]].\n\n'+vivos+'\n')
# --- entrada
n_reg=len(reg); n_ref=len(ref)
ent=f"""---
data: 2026-09-14
titulo: Índice do cofre — a entrada
estado: curado; {n_reg} registros + {n_ref} referências + {n_vivos} documentos vivos; em camadas desde 14/09/2026 — o main está em ec41ab9d
tipo: indice
---

# Índice do cofre M4 — entrada

> 🔴 **Este arquivo é CURADO — o contrário do que está em `log/`.** Registro é append-only e nunca se corrige;
> o `estado:` dele congela na escrita. Aqui é onde a correção mora: quando um número morrer, edite a linha.
>
> **Como ler sem gastar a janela:** esta entrada é curta. Escolha o dia ou o grupo, abra **um** subíndice em
> `indice/` (o gancho completo de cada arquivo, com número e régua), e só então abra **um** arquivo.
> `grep '^resumo:' log/` dá a camada 3 de graça nos registros de 14/09 em diante. `lovable/` nunca se lê inteiro.

**{n_reg} registros** (01/09 → hoje, sem buraco) · **{n_ref} referências** (desenho, decisão, inventário — 25/07 a 14/09) ·
**{n_vivos} documentos vivos** · a era Lovable inteira em `lovable/`.

---

## O que está aberto — morde na próxima sessão

{aberto}

---

## Por dia → [[registros-2026-09]]

"""
for k,res,linhas in dias:
    ent+=f"- **[[registros-2026-09#{k}|{k}]]** · {len(linhas)} — {res}\n"
ent+="""
---

## Referências por tema → [[referencias]]

"""
for gi,tit,linhas in grupos:
    ent+=f"- **[[referencias#{gi}. {tit}|{gi}. {tit}]]** · {len(linhas)}\n"
ent+=f"""
---

## Documentos vivos → [[vivos]]

{n_vivos} documentos que podem ser reescritos: a convenção, o índice de consolidação, o Documento Bruto, o HANDOFF do leitor, as decisões do andaime, os inventários do dia do corte e o LEIA-ME da era Lovable.

---

## 🔴 Correções que este índice carrega, e o log não pode carregar

{corr}
"""
open(f'{M4}/INDICE.md','w',encoding='utf-8').write(ent)
# --- prova: wikilinks resolvem (inclusive com #cabeçalho e |alias)
nomes=set(os.path.basename(f)[:-3] for f in glob.glob(f'{M4}/**/*.md',recursive=True))
def cabecalhos(nome):
    f=[x for x in glob.glob(f'{M4}/**/{nome}.md',recursive=True)][0]
    return set(re.sub(r'^#+\s*','',l).strip() for l in open(f,encoding='utf-8') if l.startswith('#'))
orf=[]
for f in [f'{M4}/INDICE.md']+glob.glob(f'{M4}/indice/*.md'):
    for l in re.findall(r'\[\[([^\]]+)\]\]', open(f,encoding='utf-8').read()):
        alvo=l.split('|')[0]; nome,_,cab=alvo.partition('#')
        if nome not in nomes: orf.append((os.path.basename(f),l)); continue
        if cab and cab not in cabecalhos(nome): orf.append((os.path.basename(f),'#'+cab))
assert not orf, f'órfãos: {orf[:6]}'
tam={os.path.basename(f):os.path.getsize(f) for f in [f'{M4}/INDICE.md']+glob.glob(f'{M4}/indice/*.md')}
print('ok ·', n_reg,'registros ·',n_ref,'referências ·',n_vivos,'vivos · tamanhos:',tam)
