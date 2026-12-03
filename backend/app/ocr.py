"""Optional OCR, used to fill in the text of detected elements.

Enabled with ENABLE_OCR=true and `pip install -r requirements-ocr.txt`. If the package is
missing, OCR is reported as unavailable and everything else keeps working.
"""

from __future__ import annotations

import logging
import threading
from dataclasses import dataclass

import numpy as np
from PIL import Image

log = logging.getLogger(__name__)

TEXT_BEARING = {
    "heading", "text", "button", "link", "input", "badge", "label", "title", "paragraph",
    "text_heading", "textarea", "select", "dropdown", "tab", "menu_item", "nav_item", "chip", "tag",
}


@dataclass(frozen=True)
class TextLine:
    text: str
    x1: float
    y1: float
    x2: float
    y2: float

    @property
    def cx(self) -> float:
        return (self.x1 + self.x2) / 2

    @property
    def cy(self) -> float:
        return (self.y1 + self.y2) / 2


class OcrEngine:
    def __init__(self) -> None:
        self._engine = None
        self._error: str | None = None
        self._lock = threading.Lock()

    @property
    def error(self) -> str | None:
        return self._error

    def load(self) -> bool:
        if self._engine is not None:
            return True
        try:
            from rapidocr_onnxruntime import RapidOCR
        except ImportError:
            self._error = "OCR is enabled but rapidocr-onnxruntime is not installed (requirements-ocr.txt)."
            log.warning(self._error)
            return False
        try:
            self._engine = RapidOCR()
        except Exception as exc:  # noqa: BLE001
            self._error = f"OCR failed to initialise: {exc}"
            log.exception("OCR failed to initialise")
            return False
        return True

    def read(self, image: Image.Image) -> list[TextLine]:
        if not self.load():
            return []
        with self._lock:
            result, _ = self._engine(np.asarray(image))  # type: ignore[misc]
        lines: list[TextLine] = []
        for box, text, _score in result or []:
            xs = [float(p[0]) for p in box]
            ys = [float(p[1]) for p in box]
            if text and text.strip():
                lines.append(TextLine(text.strip(), min(xs), min(ys), max(xs), max(ys)))
        return lines


def assign_text(elements: list[dict], lines: list[TextLine]) -> None:
    """Attach OCR lines to the smallest text-bearing element containing each line's centre.

    `elements` are dicts with type/x/y/w/h/text; only elements with empty text are filled.
    """
    if not lines:
        return
    buckets: dict[int, list[TextLine]] = {}
    for line in lines:
        best, best_area = None, float("inf")
        for index, el in enumerate(elements):
            if el["type"].lower().replace("-", "_").replace(" ", "_") not in TEXT_BEARING:
                continue
            if el["x"] <= line.cx <= el["x"] + el["w"] and el["y"] <= line.cy <= el["y"] + el["h"]:
                area = el["w"] * el["h"]
                if area < best_area:
                    best, best_area = index, area
        if best is not None:
            buckets.setdefault(best, []).append(line)
    for index, found in buckets.items():
        if elements[index].get("text"):
            continue
        found.sort(key=lambda ln: (round(ln.cy / max(1.0, ln.y2 - ln.y1)), ln.x1))
        elements[index]["text"] = " ".join(ln.text for ln in found)[:2000]
