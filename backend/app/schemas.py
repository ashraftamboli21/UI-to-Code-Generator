"""Request/response models. Shapes match `src/lib/backendApi.ts` in the frontend."""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field, field_validator


class Canvas(BaseModel):
    width: int = Field(gt=0, description="Image width in pixels.")
    height: int = Field(gt=0, description="Image height in pixels.")


class Element(BaseModel):
    """One UI element. Coordinates are pixels in the canvas space (top-left origin)."""

    model_config = ConfigDict(extra="ignore")

    type: str = Field(min_length=1, max_length=64, description="Element class, e.g. button, navbar, card.")
    x: float
    y: float
    w: float = Field(ge=0)
    h: float = Field(ge=0)
    confidence: float = Field(default=1.0, ge=0, le=1)
    text: str = Field(default="", max_length=2000)

    @field_validator("type")
    @classmethod
    def _normalize_type(cls, value: str) -> str:
        return value.strip()

    @field_validator("text", mode="before")
    @classmethod
    def _text_none(cls, value: object) -> object:
        return "" if value is None else value


class Detections(BaseModel):
    canvas: Canvas
    elements: list[Element]


class DetectResponse(BaseModel):
    detections: Detections
    model: str = Field(description="File name of the model that produced the detections.")
    inference_ms: float
    ocr: bool = Field(description="Whether OCR text was attached to the elements.")


class GenerateResponse(BaseModel):
    html: str = Field(description="Self-contained HTML document.")
    react: str = Field(description="React component (single file, no dependencies).")
    css: str = Field(description="The stylesheet shared by both outputs.")
    files: dict[str, str] = Field(default_factory=dict, description="Generated project files for the selected framework and language.")
    entry: str = Field(default="src/GeneratedPage.jsx", description="Primary generated source file path.")
    detections: Detections
    stats: dict[str, float | int]


class ModelInfo(BaseModel):
    loaded: bool
    name: str | None
    runtime: str | None
    classes: list[str]
    image_size: int | None
    error: str | None


class HealthResponse(BaseModel):
    status: str
    version: str
    model: ModelInfo
    ocr: bool


class AuthUser(BaseModel):
    id: int
    name: str
    email: str


class RegisterRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=128)


class AuthResponse(BaseModel):
    token: str
    user: AuthUser
