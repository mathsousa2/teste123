"""Peça comum das redes que vendem pelo checkout EVO/W12 («…/<dns>/<idFilial>/site/oportunidade»: Nation, CTRC).
A página do checkout é um app Angular sem dado no HTML; o próprio app lê a API pública evo-totem-api-core:
  1. GET v1/autenticacao?dns=<dns>&idFilial=<id>  → token ANÔNIMO que o checkout recebe para qualquer visitante
     (não é login nem credencial nossa; só identifica a academia);
  2. GET v1/contrato?idFilial=<id>&idGrupoAtividade=0&origem=0 (origem 0 = SITE) → planos à venda;
  3. GET v1/configuracao/dados-academia → endereço cadastrado da unidade.
Arquivo começa com «_»: não é rede (rodar.py ignora)."""
import re

API = "https://evo-totem-api-core.w12app.com.br/api/"
UF = {"acre": "AC", "alagoas": "AL", "amapá": "AP", "amazonas": "AM", "bahia": "BA", "ceará": "CE", "distrito federal": "DF",
      "espírito santo": "ES", "goiás": "GO", "maranhão": "MA", "mato grosso": "MT", "mato grosso do sul": "MS",
      "minas gerais": "MG", "pará": "PA", "paraíba": "PB", "paraná": "PR", "pernambuco": "PE", "piauí": "PI",
      "rio de janeiro": "RJ", "rio grande do norte": "RN", "rio grande do sul": "RS", "rondônia": "RO", "roraima": "RR",
      "santa catarina": "SC", "são paulo": "SP", "sergipe": "SE", "tocantins": "TO"}
MINUSCULAS = {"de", "da", "do", "das", "dos", "e"}


def titulo(s: str | None) -> str | None:
    """«SÃO PAULO» → «São Paulo»; texto já em caixa mista fica como veio."""
    if not s:
        return None
    s = re.sub(r"\s+", " ", s).strip()
    if s != s.upper():
        return s
    return " ".join(p.lower() if i and p.lower() in MINUSCULAS else p.capitalize() for i, p in enumerate(s.split(" ")))


class Sessao:
    def __init__(self, http, dns: str, id_filial: int | str):
        self.http, self.dns, self.id_filial = http, dns, id_filial
        a = http.json(f"{API}v1/autenticacao?dns={dns}&idFilial={id_filial}&origemFranquia=false")
        if not a or not a.get("token"):
            raise RuntimeError(f"EVO sem token para {dns}/{id_filial}")
        self.info = a
        self.cab = {"Authorization": "Bearer " + a["token"], "DNS": dns, "Accept-Language": "pt-BR", "Cliente": ""}

    def get(self, caminho: str):
        return self.http.json(API + caminho, self.cab)

    def endereco(self) -> dict:
        d = self.get("v1/configuracao/dados-academia") or {}
        cep = re.sub(r"\D", "", d.get("contatoCep") or "")
        return {"rua": titulo(d.get("endereco")), "numero": (d.get("numero") or "").strip() or None,
                "bairro": titulo(d.get("bairro")), "cidade": titulo(d.get("cidade")),
                "uf": UF.get((d.get("contatoEstado") or "").strip().lower()),
                "cep": f"{cep[:5]}-{cep[5:]}" if len(cep) == 8 else None}

    def planos(self) -> list[dict]:
        """Planos mensais: valor = mensalidade; diária/avulso de poucos dias fica de fora (valor é preço por mês)."""
        out = []
        for c in self.get(f"v1/contrato?idFilial={self.id_filial}&idGrupoAtividade=0&origem=0") or []:
            mensal = c.get("valorMensalidade") if c.get("valorMensalidade") is not None else c.get("valor")
            if mensal is None:
                continue
            if c.get("flVigenciaDias") and (c.get("vigencia") or 0) < 28:
                continue
            promo = c.get("valorPromocional")
            promo = float(promo) if promo and c.get("qtdeMesesPromocional") and float(promo) < float(mensal) else None
            out.append({"nome": re.sub(r"\s+", " ", c.get("descricao") or "").strip() or None, "valor": float(mensal),
                        "promo": promo})
        return out

    def inaugurada(self, hoje: str) -> bool | None:
        d = (self.info.get("dtInauguracao") or "")[:10]
        return None if not d else d <= hoje
