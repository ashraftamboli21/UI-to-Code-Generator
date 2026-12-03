"""Runtime configuration, read from environment variables (and an optional backend/.env file)."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
MODELS_DIR = BACKEND_DIR / "models"


def _load_dotenv(path: Path) -> None:
    """Minimal .env loader for local development. Real environment variables always win."""
    if not path.is_file():
        return
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip().removeprefix("export ").strip()
        value = value.strip().strip('"').strip("'")
        os.environ.setdefault(key, value)


def _str(name: str, default: str = "") -> str:
    return os.environ.get(name, default).strip()


def _bool(name: str, default: bool) -> bool:
    value = os.environ.get(name)
    if value is None or not value.strip():
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _int(name: str, default: int) -> int:
    value = os.environ.get(name, "").strip()
    try:
        return int(value) if value else default
    except ValueError as exc:
        raise ValueError(f"Environment variable {name} must be an integer, got {value!r}.") from exc


def _float(name: str, default: float) -> float:
    value = os.environ.get(name, "").strip()
    try:
        return float(value) if value else default
    except ValueError as exc:
        raise ValueError(f"Environment variable {name} must be a number, got {value!r}.") from exc


def _list(name: str, default: list[str]) -> list[str]:
    value = os.environ.get(name)
    if value is None:
        return default
    return [item.strip().rstrip("/") for item in value.split(",") if item.strip()]


DEFAULT_CORS_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:8443",
    "http://127.0.0.1:8443",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
]


@dataclass(frozen=True)
class Settings:
    app_name: str = "FrameShift API"
    environment: str = "development"

    # --- Model -------------------------------------------------------------
    model_path: str = ""  # explicit path; otherwise models/ is searched
    model_url: str = ""  # downloaded to models/ at startup if no local model exists
    class_names: list[str] = field(default_factory=list)  # override names embedded in the model
    conf_threshold: float = 0.25
    iou_threshold: float = 0.45
    max_detections: int = 300
    image_size: int = 0  # 0 = use the size the model was exported with (fallback 640)
    inference_threads: int = 0  # 0 = let onnxruntime decide
    max_concurrent_inferences: int = 1

    # --- OCR ---------------------------------------------------------------
    enable_ocr: bool = False

    # --- Uploads -----------------------------------------------------------
    max_upload_mb: float = 10.0
    max_image_pixels: int = 40_000_000
    max_elements: int = 500

    # --- Code generation ---------------------------------------------------
    embed_images: bool = True
    max_embedded_image_kb: int = 2500

    # --- HTTP --------------------------------------------------------------
    cors_origins: list[str] = field(default_factory=lambda: list(DEFAULT_CORS_ORIGINS))
    cors_origin_regex: str = ""
    rate_limit_per_minute: int = 30
    enable_docs: bool = True

    # --- Auth --------------------------------------------------------------
    auth_db_path: str = ""
    auth_secret: str = ""

    @property
    def max_upload_bytes(self) -> int:
        return int(self.max_upload_mb * 1024 * 1024)

    @property
    def is_production(self) -> bool:
        return self.environment.lower() in {"production", "prod"}


def load_settings() -> Settings:
    _load_dotenv(BACKEND_DIR / ".env")
    return Settings(
        app_name=_str("APP_NAME", "FrameShift API"),
        environment=_str("ENVIRONMENT", "development"),
        model_path=_str("YOLO_MODEL_PATH"),
        model_url=_str("MODEL_URL"),
        class_names=_list("CLASS_NAMES", []),
        conf_threshold=_float("CONF_THRESHOLD", 0.25),
        iou_threshold=_float("IOU_THRESHOLD", 0.45),
        max_detections=_int("MAX_DETECTIONS", 300),
        image_size=_int("IMAGE_SIZE", 0),
        inference_threads=_int("INFERENCE_THREADS", 0),
        max_concurrent_inferences=max(1, _int("MAX_CONCURRENT_INFERENCES", 1)),
        enable_ocr=_bool("ENABLE_OCR", False),
        max_upload_mb=_float("MAX_UPLOAD_MB", 10.0),
        max_image_pixels=_int("MAX_IMAGE_PIXELS", 40_000_000),
        max_elements=_int("MAX_ELEMENTS", 500),
        embed_images=_bool("EMBED_IMAGES", True),
        max_embedded_image_kb=_int("MAX_EMBEDDED_IMAGE_KB", 2500),
        cors_origins=_list("CORS_ORIGINS", list(DEFAULT_CORS_ORIGINS)),
        cors_origin_regex=_str("CORS_ORIGIN_REGEX"),
        rate_limit_per_minute=_int("RATE_LIMIT_PER_MINUTE", 30),
        enable_docs=_bool("ENABLE_DOCS", True),
        auth_db_path=_str("AUTH_DB_PATH"),
        auth_secret=_str("AUTH_SECRET"),
    )
