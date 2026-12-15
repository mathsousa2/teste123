# Coletor do M4 no Fly.io — construir a partir da RAIZ do repositório:
#   fly deploy --config coletor/fly/fly.toml --dockerfile coletor/fly/Dockerfile --build-only --push --image-label <rótulo>
FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends postgresql-client ca-certificates tzdata \
 && rm -rf /var/lib/apt/lists/*
ENV TZ=America/Sao_Paulo PYTHONUNBUFFERED=1 COLETOR_DADOS=/dados COLETOR_DESTINO=producao
WORKDIR /app
COPY coletor /app/coletor
COPY scripts/regiao/casar_totalpass.py /app/scripts/regiao/casar_totalpass.py
# estado já lido no Mac (posto por instalar.sh; fora do git) — copiado para o disco /dados só na 1ª vez
COPY coletor/fly/semente /app/semente
CMD ["python3", "-m", "coletor.agenda"]
