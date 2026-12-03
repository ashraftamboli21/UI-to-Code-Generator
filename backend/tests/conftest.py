from __future__ import annotations

import io
import sys
from dataclasses import replace
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.config import Settings  # noqa: E402
from app.detector import RawDetection  # noqa: E402
from app.main import create_app  # noqa: E402

# Layout of the synthetic 1440x900 "landing page" screenshot.
BOXES = {
    "navbar": (0, 0, 1440, 72),
    "logo": (40, 20, 120, 32),
    "nav_button": (1260, 16, 140, 40),
    "heading": (320, 180, 800, 80),
    "cta": (620, 300, 200, 52),
    "card1": (120, 440, 380, 260),
    "card2": (530, 440, 380, 260),
    "card3": (940, 440, 380, 260),
}


def make_screenshot(width: int = 1440, height: int = 900) -> Image.Image:
    img = Image.new("RGB", (width, height), (248, 250, 252))
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, 1439, 71), fill=(15, 23, 42))
    d.rectangle((40, 20, 159, 51), fill=(99, 102, 241))
    d.rounded_rectangle((1260, 16, 1399, 55), radius=8, fill=(99, 102, 241))
    d.rectangle((320, 180, 1119, 259), fill=(248, 250, 252))
    d.text((340, 200), "Ship faster", fill=(15, 23, 42))
    d.rounded_rectangle((620, 300, 819, 351), radius=26, fill=(16, 185, 129))
    for x in (120, 530, 940):
        d.rounded_rectangle((x, 440, x + 379, 699), radius=16, fill=(255, 255, 255), outline=(226, 232, 240))
    return img


def png_bytes(img: Image.Image, fmt: str = "PNG") -> bytes:
    buf = io.BytesIO()
    img.save(buf, fmt)
    return buf.getvalue()


class FakeDetector:
    name = "fake.onnx"
    runtime = "fake"
    names = ["navbar", "button", "card", "text_heading", "image"]
    image_size = 640

    def __init__(self) -> None:
        self.calls = 0

    def predict(self, image: Image.Image) -> list[RawDetection]:
        self.calls += 1
        out = []
        for key, (x, y, w, h) in BOXES.items():
            label = {"logo": "image", "nav_button": "button", "cta": "button", "heading": "text_heading"}.get(key, key.rstrip("123"))
            out.append(RawDetection(label, 0.9, x, y, x + w, y + h))
        return out


@pytest.fixture()
def settings(tmp_path: Path) -> Settings:
    return Settings(
        rate_limit_per_minute=0,
        cors_origins=["http://localhost:5173", "https://frameshift.vercel.app"],
        auth_db_path=str(tmp_path / "test_auth.db"),
        auth_secret="test-secret-key",
    )


@pytest.fixture()
def detector() -> FakeDetector:
    return FakeDetector()


@pytest.fixture()
def client(settings: Settings, detector: FakeDetector):
    with TestClient(create_app(settings, detector=detector)) as c:
        yield c


@pytest.fixture()
def client_factory(tmp_path: Path):
    clients = []

    def make(settings: Settings | None = None, detector=None, **overrides):
        base = settings or Settings(
            rate_limit_per_minute=0,
            auth_db_path=str(tmp_path / f"factory_{len(clients)}.db"),
            auth_secret="test-secret-key",
        )
        s = replace(base, **overrides)
        c = TestClient(create_app(s, detector=detector, load_model=detector is None))
        c.__enter__()
        clients.append(c)
        return c

    yield make
    for c in clients:
        c.__exit__(None, None, None)


@pytest.fixture()
def screenshot_png() -> bytes:
    return png_bytes(make_screenshot())
