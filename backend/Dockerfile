# syntax=docker/dockerfile:1
FROM python:3.11-slim

ARG INSTALL_OCR=false

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    ENVIRONMENT=production \
    PORT=8000

WORKDIR /app

# Create non-root user and writable models directory (for MODEL_URL downloads)
RUN useradd --create-home --uid 10001 appuser && \
    mkdir -p /app/models && \
    chown -R appuser:appuser /app

COPY requirements.txt requirements-ocr.txt ./
RUN pip install --upgrade pip && \
    if [ "$INSTALL_OCR" = "true" ]; then \
      pip install -r requirements-ocr.txt; \
    else \
      pip install -r requirements.txt; \
    fi

COPY --chown=appuser:appuser app ./app
COPY --chown=appuser:appuser models ./models

USER appuser

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD python -c "import os, urllib.request; urllib.request.urlopen(f'http://127.0.0.1:{os.environ.get(\"PORT\", \"8000\")}/health', timeout=3)"

CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers --forwarded-allow-ips='*'"]
