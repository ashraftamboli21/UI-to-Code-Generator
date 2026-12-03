"""FrameShift backend: YOLO UI-element detection and screenshot-to-code generation."""

from __future__ import annotations

import asyncio
import json
import logging
import time
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Request, UploadFile, status
from fastapi.concurrency import run_in_threadpool
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
from PIL import Image
from pydantic import ValidationError

from . import __version__
from .auth import AuthService
from .codegen import generate_code
from .config import Settings, load_settings
from .detector import Detector, ModelUnavailable, load_detector
from .imaging import decode_image, read_upload
from .ocr import OcrEngine, assign_text
from .ratelimit import RateLimiter, client_key
from .schemas import (
    AuthResponse,
    AuthUser,
    Canvas,
    DetectResponse,
    Detections,
    Element,
    GenerateResponse,
    HealthResponse,
    LoginRequest,
    ModelInfo,
    RegisterRequest,
)

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("frameshift")


class ModelState:
    """Holds the loaded detector, or the reason it could not be loaded."""

    def __init__(self, settings: Settings, detector: Detector | None = None) -> None:
        self.settings = settings
        self.detector = detector
        self.error: str | None = None

    def load(self) -> None:
        if self.detector is not None:
            return
        try:
            self.detector = load_detector(self.settings)
            self.error = None
        except ModelUnavailable as exc:
            self.error = str(exc)
            log.error("Model unavailable: %s", exc)
        except Exception as exc:  # noqa: BLE001 - keep the API up and report through /health
            self.error = f"Failed to load the model: {exc}"
            log.exception("Failed to load the model")

    def require(self) -> Detector:
        if self.detector is None:
            raise HTTPException(
                status.HTTP_503_SERVICE_UNAVAILABLE,
                self.error or "The detection model is not loaded yet.",
            )
        return self.detector

    def info(self) -> ModelInfo:
        d = self.detector
        return ModelInfo(
            loaded=d is not None,
            name=d.name if d else None,
            runtime=d.runtime if d else None,
            classes=list(d.names) if d else [],
            image_size=d.image_size if d else None,
            error=self.error,
        )


def create_app(settings: Settings | None = None, detector: Detector | None = None, load_model: bool = True) -> FastAPI:
    settings = settings or load_settings()
    model = ModelState(settings, detector)
    auth = AuthService(settings)
    ocr = OcrEngine() if settings.enable_ocr else None
    limiter = RateLimiter(settings.rate_limit_per_minute)
    inference_slots = asyncio.Semaphore(settings.max_concurrent_inferences)

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        if load_model:
            await run_in_threadpool(model.load)
        if ocr is not None:
            await run_in_threadpool(ocr.load)
        yield

    app = FastAPI(
        title=settings.app_name,
        version=__version__,
        description="Detects UI elements in screenshots with a YOLO model and turns them into HTML and React code.",
        lifespan=lifespan,
        docs_url="/docs" if settings.enable_docs else None,
        redoc_url=None,
        openapi_url="/openapi.json" if settings.enable_docs else None,
    )
    app.state.settings = settings
    app.state.model = model
    app.state.ocr = ocr

    allow_all = "*" in settings.cors_origins
    app.add_middleware(GZipMiddleware, minimum_size=1024)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"] if allow_all else settings.cors_origins,
        allow_origin_regex=settings.cors_origin_regex or None,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["*"],
        max_age=600,
    )

    @app.middleware("http")
    async def headers_and_timing(request: Request, call_next):
        started = time.perf_counter()
        response = await call_next(request)
        elapsed = (time.perf_counter() - started) * 1000
        response.headers["X-Process-Time-Ms"] = f"{elapsed:.1f}"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "no-referrer"
        if request.url.path.startswith("/api/"):
            log.info("%s %s -> %s in %.0f ms", request.method, request.url.path, response.status_code, elapsed)
        return response

    # -- error handling ----------------------------------------------------------------

    @app.exception_handler(RequestValidationError)
    async def validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
        return JSONResponse(status_code=422, content={"detail": _format_errors(exc.errors())})

    @app.exception_handler(Exception)
    async def unhandled_error(request: Request, exc: Exception) -> JSONResponse:
        log.exception("Unhandled error on %s %s", request.method, request.url.path)
        return JSONResponse(status_code=500, content={"detail": "Internal server error. Please try again."})

    def rate_limit(request: Request) -> None:
        limiter.check(client_key(request))

    # -- helpers -----------------------------------------------------------------------

    async def load_image(file: UploadFile) -> Image.Image:
        data = await read_upload(file, settings.max_upload_bytes)
        return await run_in_threadpool(decode_image, data, settings.max_image_pixels)

    async def detect(image: Image.Image) -> tuple[list[dict], float]:
        detector = model.require()
        async with inference_slots:
            started = time.perf_counter()
            raw = await run_in_threadpool(detector.predict, image)
            elapsed = (time.perf_counter() - started) * 1000
        elements = [
            {
                "type": d.label,
                "x": round(d.x1, 1),
                "y": round(d.y1, 1),
                "w": round(d.x2 - d.x1, 1),
                "h": round(d.y2 - d.y1, 1),
                "confidence": round(d.confidence, 4),
                "text": "",
            }
            for d in raw
        ]
        return elements, elapsed

    async def add_text(image: Image.Image, elements: list[dict]) -> bool:
        if ocr is None or not any(not e.get("text") for e in elements):
            return False
        async with inference_slots:
            lines = await run_in_threadpool(ocr.read, image)
        assign_text(elements, lines)
        return ocr.error is None

    # -- routes ------------------------------------------------------------------------

    @app.get("/", include_in_schema=False)
    async def root() -> dict[str, str]:
        return {
            "name": settings.app_name,
            "version": __version__,
            "health": "/health",
            "docs": "/docs" if settings.enable_docs else "disabled",
        }

    @app.get("/health", response_model=HealthResponse, tags=["system"])
    async def health() -> HealthResponse:
        """Liveness + model status. Always 200 so the service stays up while you fix a missing model."""
        return HealthResponse(
            status="ok" if model.detector is not None else "degraded",
            version=__version__,
            model=model.info(),
            ocr=ocr is not None and ocr.error is None,
        )

    @app.head("/health", include_in_schema=False)
    async def health_head() -> None:
        return None

    @app.get("/api/model", response_model=ModelInfo, tags=["system"])
    async def model_info() -> ModelInfo:
        return model.info()

    @app.post("/api/detect", response_model=DetectResponse, tags=["vision"], dependencies=[Depends(rate_limit)])
    async def detect_route(file: UploadFile = File(..., description="Screenshot (PNG, JPEG, WebP, GIF, BMP).")):
        """Detect UI elements. Coordinates are pixels in the uploaded image."""
        image = await load_image(file)
        elements, elapsed = await detect(image)
        used_ocr = await add_text(image, elements)
        width, height = image.size
        return DetectResponse(
            detections=Detections(canvas=Canvas(width=width, height=height), elements=[Element(**e) for e in elements]),
            model=model.require().name,
            inference_ms=round(elapsed, 1),
            ocr=used_ocr,
        )

    @app.post("/api/auth/register", response_model=AuthResponse, tags=["auth"], dependencies=[Depends(rate_limit)])
    async def register_route(payload: RegisterRequest) -> AuthResponse:
        user, token = await run_in_threadpool(auth.register, payload.name, payload.email, payload.password)
        return AuthResponse(token=token, user=AuthUser(**user))

    @app.post("/api/auth/login", response_model=AuthResponse, tags=["auth"], dependencies=[Depends(rate_limit)])
    async def login_route(payload: LoginRequest) -> AuthResponse:
        user, token = await run_in_threadpool(auth.login, payload.email, payload.password)
        return AuthResponse(token=token, user=AuthUser(**user))

    @app.get("/api/auth/me", response_model=AuthUser, tags=["auth"])
    async def me_route(authorization: str | None = Header(default=None)) -> AuthUser:
        if not authorization or not authorization.lower().startswith("bearer "):
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Authentication required.")
        token = authorization.split(" ", 1)[1].strip()
        user = await run_in_threadpool(auth.verify_token, token)
        return AuthUser(**user)

    @app.post("/api/generate", response_model=GenerateResponse, tags=["vision"], dependencies=[Depends(rate_limit)])
    async def generate_route(
        file: UploadFile = File(..., description="The same screenshot the detections refer to."),
        detections: str | None = Form(
            None,
            description='JSON: {"canvas": {"width", "height"}, "elements": [{"type", "x", "y", "w", "h", "text"?}]}. '
            "If omitted, the model detects the elements first.",
        ),
        framework: str = Form("react", description="Target framework: react, next, vue, angular, or html."),
        language: str = Form("ts", description="Target language: ts or js."),
        styling: str = Form("css", description="Target styling: css, scss, tailwind, or styled."),
    ):
        """Generate responsive code in the chosen framework and language from a screenshot."""
        image = await load_image(file)
        width, height = image.size

        if detections and detections.strip():
            parsed = _parse_detections(detections)
            if len(parsed.elements) > settings.max_elements:
                raise HTTPException(422, f"Too many elements ({len(parsed.elements)}); the limit is {settings.max_elements}.")
            sx, sy = width / parsed.canvas.width, height / parsed.canvas.height
            elements = [
                {**e.model_dump(), "x": e.x * sx, "y": e.y * sy, "w": e.w * sx, "h": e.h * sy}
                for e in parsed.elements
            ]
        else:
            elements, _ = await detect(image)

        await add_text(image, elements)
        title = Path(file.filename or "Generated page").stem.replace("-", " ").replace("_", " ").strip() or "Generated page"
        code = await run_in_threadpool(
            lambda: generate_code(
                image,
                elements,
                title=title[:80],
                framework=framework,
                language=language,
                styling=styling,
                embed_images=settings.embed_images,
                image_budget_kb=settings.max_embedded_image_kb,
            )
        )
        return GenerateResponse(
            html=code.html,
            react=code.react,
            css=code.css,
            files=code.files,
            entry=code.entry,
            detections=Detections(
                canvas=Canvas(width=width, height=height),
                elements=[Element(**{**e, **{k: round(float(e[k]), 1) for k in ("x", "y", "w", "h")}}) for e in elements],
            ),
            stats=code.stats,
        )

    return app


def _parse_detections(raw: str) -> Detections:
    try:
        payload = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise HTTPException(422, f"'detections' is not valid JSON: {exc.msg}.") from exc
    try:
        return Detections.model_validate(payload)
    except ValidationError as exc:
        raise HTTPException(422, f"Invalid 'detections': {_format_errors(exc.errors())}") from exc


def _format_errors(errors: list[dict] | tuple) -> str:
    parts = []
    for error in list(errors)[:3]:
        loc = ".".join(str(p) for p in error.get("loc", ()) if p not in ("body",))
        parts.append(f"{loc}: {error.get('msg')}" if loc else str(error.get("msg")))
    return "; ".join(parts) or "Invalid request."


app = create_app()
