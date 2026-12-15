"""Conferência antes de gravar: coleta suspeita não substitui a anterior.

Regra: «não veio» ≠ «fechou». Se a coleta nova de uma rede trouxer bem menos unidades que a última boa
(site mudou, API caiu, paginação quebrou), ela é RECUSADA e a anterior continua valendo — e o coletor avisa.
"""

QUEDA_MAX = 0.20   # mais de 20% a menos de uma vez = suspeito
MIN_CAMPOS = ("unidade", "cidade")


def conferir(nova: list[dict], anterior: int | None, tolera_sem_cidade: float = 0.1) -> tuple[bool, str]:
    """(aceita?, motivo). `anterior` = quantas unidades a última coleta boa tinha (None = primeira vez).
    `tolera_sem_cidade`: fração aceitável de unidades sem cidade (a rede pode declarar outra — ex.: Gaviões, endereço escrito à mão)."""
    if not nova:
        return False, "veio vazia"
    if any(not u.get("unidade") for u in nova):
        return False, "unidade sem nome (formato do site mudou?)"
    sem = [u for u in nova if not u.get("cidade")]
    if len(sem) > tolera_sem_cidade * len(nova):
        return False, f"{len(sem)} de {len(nova)} unidades sem cidade (formato do site mudou?)"
    sem_posicao = sum(1 for u in nova if u.get("lat") is None and not u.get("endereco"))
    if sem_posicao > 0.3 * len(nova):
        return False, f"{sem_posicao} de {len(nova)} unidades sem posição nem endereço"
    if anterior and len(nova) < (1 - QUEDA_MAX) * anterior:
        return False, f"caiu de {anterior} para {len(nova)} unidades de uma vez"
    return True, "ok"
