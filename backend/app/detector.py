"""YOLO inference.

Two runtimes are supported:

* ``OnnxDetector``  – an ONNX export of the model, run with onnxruntime. Small memory
  footprint, no PyTorch needed. Handles YOLOv5, YOLOv8/v11 and end-to-end (YOLOv10/YOLO26)
  output layouts.
* ``UltralyticsDetector`` – a native ``.pt`` checkpoint, run with the ``ultralytics`` package
  (install requirements-torch.txt).
"""

from __future__ import annotations

import ast
import logging
import threading
import time
import urllib.parse
import urllib.request
from dataclasses import dataclass
from pathlib import Path
from typing import Protocol

import numpy as np
from PIL import Image

from .config import MODELS_DIR, Settings

log = logging.getLogger(__name__)


@dataclass(frozen=True)
class RawDetection:
    label: str
    confidence: float
    x1: float
    y1: float
    x2: float
    y2: float


class Detector(Protocol):
    name: str
    runtime: str
    names: list[str]
    image_size: int

    def predict(self, image: Image.Image) -> list[RawDetection]: ...


class ModelUnavailable(RuntimeError):
    """Raised when no model could be loaded; the message is shown to API clients."""


# --------------------------------------------------------------------------------------
# Helpers
# --------------------------------------------------------------------------------------


def parse_names(raw: object) -> list[str]:
    """Parse class names from ultralytics metadata (dict repr, list repr, or comma list)."""
    if raw is None:
        return []
    value = raw
    if isinstance(raw, str):
        text = raw.strip()
        if not text:
            return []
        try:
            value = ast.literal_eval(text)
        except (ValueError, SyntaxError):
            return [part.strip() for part in text.split(",") if part.strip()]
    if isinstance(value, dict):
        return [str(value[k]) for k in sorted(value, key=lambda k: int(k))]
    if isinstance(value, (list, tuple)):
        return [str(v) for v in value]
    return []


def letterbox(image: Image.Image, size: tuple[int, int]) -> tuple[np.ndarray, float, float, float]:
    """Resize keeping aspect ratio and pad to `size` (h, w). Returns CHW float32 + transform."""
    target_h, target_w = size
    width, height = image.size
    ratio = min(target_w / width, target_h / height)
    new_w, new_h = max(1, round(width * ratio)), max(1, round(height * ratio))
    resized = image.resize((new_w, new_h), Image.Resampling.BILINEAR)
    canvas = Image.new("RGB", (target_w, target_h), (114, 114, 114))
    pad_x, pad_y = (target_w - new_w) / 2, (target_h - new_h) / 2
    canvas.paste(resized, (int(round(pad_x - 0.1)), int(round(pad_y - 0.1))))
    array = np.asarray(canvas, dtype=np.float32) / 255.0
    return array.transpose(2, 0, 1)[None], ratio, int(round(pad_x - 0.1)), int(round(pad_y - 0.1))


def nms(boxes: np.ndarray, scores: np.ndarray, classes: np.ndarray, iou_threshold: float) -> np.ndarray:
    """Class-aware greedy non-maximum suppression. `boxes` are xyxy. Returns kept indices."""
    if len(boxes) == 0:
        return np.empty(0, dtype=np.int64)
    offset = classes.astype(np.float32)[:, None] * (float(boxes.max()) + 1.0)
    shifted = boxes + offset
    x1, y1, x2, y2 = shifted.T
    areas = np.clip(x2 - x1, 0, None) * np.clip(y2 - y1, 0, None)
    order = scores.argsort()[::-1]
    keep: list[int] = []
    while order.size:
        i = int(order[0])
        keep.append(i)
        rest = order[1:]
        xx1 = np.maximum(x1[i], x1[rest])
        yy1 = np.maximum(y1[i], y1[rest])
        xx2 = np.minimum(x2[i], x2[rest])
        yy2 = np.minimum(y2[i], y2[rest])
        inter = np.clip(xx2 - xx1, 0, None) * np.clip(yy2 - yy1, 0, None)
        iou = inter / (areas[i] + areas[rest] - inter + 1e-9)
        order = rest[iou <= iou_threshold]
    return np.asarray(keep, dtype=np.int64)


def decode_output(
    output: np.ndarray,
    num_classes: int,
    conf_threshold: float,
    end_to_end: bool = False,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, bool]:
    """Turn a raw YOLO output tensor into (xyxy boxes, scores, class ids, already_nms).

    Box coordinates are in the letterboxed input space.
    """
    pred = np.asarray(output, dtype=np.float32)
    while pred.ndim > 2 and pred.shape[0] == 1:
        pred = pred[0]
    if pred.ndim != 2:
        raise ValueError(f"Unsupported YOLO output shape {output.shape}.")
    nc = num_classes
    if end_to_end:
        if pred.shape[0] == 6 and pred.shape[1] != 6:
            pred = pred.T
    elif nc and pred.shape[0] in (4 + nc, 5 + nc) and pred.shape[1] not in (4 + nc, 5 + nc):
        pred = pred.T
    elif pred.shape[0] < pred.shape[1]:  # YOLOv8 style (4 + nc, anchors) -> (anchors, 4 + nc)
        pred = pred.T
    cols = pred.shape[1]

    if end_to_end or (cols == 6 and nc not in (1, 2) and pred.shape[0] <= 1000):
        layout = "e2e"
    elif nc and cols == 4 + nc:
        layout = "v8"
    elif nc and cols == 5 + nc:
        layout = "v5"
    elif cols == 6 and pred.shape[0] <= 1000:
        layout = "e2e"
    else:
        layout = "v8"  # unknown class count: assume the modern layout

    if layout == "e2e":
        scores = pred[:, 4]
        mask = scores >= conf_threshold
        return pred[mask, :4], scores[mask], pred[mask, 5].astype(np.int64), True

    if layout == "v5":
        class_scores = pred[:, 5:] * pred[:, 4:5]
    else:
        class_scores = pred[:, 4:]
    if class_scores.shape[1] == 0:
        raise ValueError(f"YOLO output has no class score columns (shape {output.shape}).")
    class_ids = class_scores.argmax(axis=1)
    scores = class_scores[np.arange(len(class_scores)), class_ids]
    mask = scores >= conf_threshold
    cxcywh = pred[mask, :4]
    boxes = np.empty_like(cxcywh)
    boxes[:, 0] = cxcywh[:, 0] - cxcywh[:, 2] / 2
    boxes[:, 1] = cxcywh[:, 1] - cxcywh[:, 3] / 2
    boxes[:, 2] = cxcywh[:, 0] + cxcywh[:, 2] / 2
    boxes[:, 3] = cxcywh[:, 1] + cxcywh[:, 3] / 2
    return boxes, scores[mask], class_ids[mask], False


# --------------------------------------------------------------------------------------
# ONNX runtime
# --------------------------------------------------------------------------------------


class OnnxDetector:
    runtime = "onnxruntime"

    def __init__(self, path: Path, settings: Settings) -> None:
        import onnxruntime as ort

        options = ort.SessionOptions()
        options.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        if settings.inference_threads > 0:
            options.intra_op_num_threads = settings.inference_threads
        self.session = ort.InferenceSession(str(path), options, providers=["CPUExecutionProvider"])
        self.name = path.name
        self.settings = settings

        model_input = self.session.get_inputs()[0]
        self.input_name = model_input.name
        self.input_dtype = np.float16 if "float16" in model_input.type else np.float32
        metadata = self.session.get_modelmeta().custom_metadata_map or {}

        self.names = settings.class_names or parse_names(metadata.get("names"))
        self.end_to_end = str(metadata.get("end2end", "")).lower() == "true"

        shape = model_input.shape  # [1, 3, H, W], possibly symbolic
        fixed = [d for d in shape[2:4] if isinstance(d, int) and d > 0]
        if len(fixed) == 2:
            self.input_hw = (int(shape[2]), int(shape[3]))
        else:
            size = settings.image_size or _metadata_imgsz(metadata) or 640
            self.input_hw = (size, size)
        self.image_size = max(self.input_hw)

    def predict(self, image: Image.Image) -> list[RawDetection]:
        tensor, ratio, pad_x, pad_y = letterbox(image, self.input_hw)
        output = self.session.run(None, {self.input_name: tensor.astype(self.input_dtype)})[0]

        boxes, scores, class_ids, done = decode_output(
            output, len(self.names), self.settings.conf_threshold, self.end_to_end
        )
        if not done and len(boxes):
            keep = nms(boxes, scores, class_ids, self.settings.iou_threshold)
            boxes, scores, class_ids = boxes[keep], scores[keep], class_ids[keep]
        order = scores.argsort()[::-1][: self.settings.max_detections]

        width, height = image.size
        results: list[RawDetection] = []
        for i in order:
            x1, y1, x2, y2 = boxes[i]
            x1 = float(np.clip((x1 - pad_x) / ratio, 0, width))
            x2 = float(np.clip((x2 - pad_x) / ratio, 0, width))
            y1 = float(np.clip((y1 - pad_y) / ratio, 0, height))
            y2 = float(np.clip((y2 - pad_y) / ratio, 0, height))
            if x2 - x1 < 1 or y2 - y1 < 1:
                continue
            results.append(RawDetection(self._label(int(class_ids[i])), float(scores[i]), x1, y1, x2, y2))
        return results

    def _label(self, class_id: int) -> str:
        return self.names[class_id] if 0 <= class_id < len(self.names) else f"class_{class_id}"


def _metadata_imgsz(metadata: dict[str, str]) -> int:
    parsed = parse_names(metadata.get("imgsz"))
    try:
        return max(int(v) for v in parsed) if parsed else 0
    except ValueError:
        return 0


# --------------------------------------------------------------------------------------
# Ultralytics (.pt)
# --------------------------------------------------------------------------------------


class UltralyticsDetector:
    runtime = "ultralytics"

    def __init__(self, path: Path, settings: Settings) -> None:
        try:
            from ultralytics import YOLO
        except ImportError as exc:
            raise ModelUnavailable(
                f"{path.name} is a PyTorch model but the 'ultralytics' package is not installed. "
                "Export it to ONNX (python scripts/export_onnx.py) or install requirements-torch.txt."
            ) from exc
        self.model = YOLO(str(path))
        self.name = path.name
        self.settings = settings
        names = getattr(self.model, "names", {}) or {}
        self.names = settings.class_names or parse_names(names)
        self.image_size = settings.image_size or 640
        self._lock = threading.Lock()  # ultralytics predictors are not thread-safe

    def predict(self, image: Image.Image) -> list[RawDetection]:
        with self._lock:
            results = self.model.predict(
                image,
                conf=self.settings.conf_threshold,
                iou=self.settings.iou_threshold,
                imgsz=self.image_size,
                max_det=self.settings.max_detections,
                verbose=False,
            )
        detections: list[RawDetection] = []
        for result in results:
            boxes = result.boxes
            xyxy = _to_numpy(boxes.xyxy)
            confs = _to_numpy(boxes.conf)
            classes = _to_numpy(boxes.cls).astype(int)
            for (x1, y1, x2, y2), conf, cls in zip(xyxy, confs, classes):
                label = self.names[cls] if 0 <= cls < len(self.names) else f"class_{cls}"
                detections.append(RawDetection(label, float(conf), float(x1), float(y1), float(x2), float(y2)))
        return detections


def _to_numpy(value: object) -> np.ndarray:
    if hasattr(value, "cpu"):
        value = value.cpu()  # type: ignore[union-attr]
    if hasattr(value, "numpy"):
        return value.numpy()  # type: ignore[union-attr]
    return np.asarray(value)


# --------------------------------------------------------------------------------------
# Loading
# --------------------------------------------------------------------------------------

MODEL_SUFFIXES = (".onnx", ".pt")


def resolve_model_path(settings: Settings) -> Path:
    if settings.model_path:
        path = Path(settings.model_path)
        if not path.is_absolute():
            path = (MODELS_DIR.parent / path).resolve()
        if not path.is_file():
            raise ModelUnavailable(f"YOLO_MODEL_PATH points to {path}, which does not exist.")
        return path

    candidates = [MODELS_DIR / f"best{suffix}" for suffix in MODEL_SUFFIXES]
    for suffix in MODEL_SUFFIXES:
        candidates += sorted(MODELS_DIR.glob(f"*{suffix}"))
    for path in candidates:
        if path.is_file():
            return path

    if settings.model_url:
        return download_model(settings.model_url)

    raise ModelUnavailable(
        "No YOLO model found. Put best.onnx (or best.pt) in backend/models/, "
        "or set YOLO_MODEL_PATH / MODEL_URL."
    )


def download_model(url: str) -> Path:
    name = Path(urllib.parse.urlparse(url).path).name or "model.onnx"
    if not name.endswith(MODEL_SUFFIXES):
        name += ".onnx"
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    target = MODELS_DIR / name
    tmp = target.with_suffix(target.suffix + ".part")
    log.info("Downloading model from %s", url)
    started = time.perf_counter()
    try:
        request = urllib.request.Request(url, headers={"User-Agent": "frameshift-backend"})
        with urllib.request.urlopen(request, timeout=120) as response, tmp.open("wb") as handle:
            while chunk := response.read(1 << 20):
                handle.write(chunk)
        tmp.replace(target)
    except Exception as exc:  # noqa: BLE001 - surfaced through /health
        tmp.unlink(missing_ok=True)
        raise ModelUnavailable(f"Could not download the model from MODEL_URL: {exc}") from exc
    log.info("Model downloaded to %s in %.1fs", target, time.perf_counter() - started)
    return target


def load_detector(settings: Settings) -> Detector:
    path = resolve_model_path(settings)
    _reject_lfs_pointer(path)
    log.info("Loading YOLO model %s", path)
    if path.suffix == ".onnx":
        detector: Detector = OnnxDetector(path, settings)
    elif path.suffix == ".pt":
        detector = UltralyticsDetector(path, settings)
    else:
        raise ModelUnavailable(f"Unsupported model format {path.suffix}. Use .onnx or .pt.")
    if not detector.names:
        log.warning("Model has no embedded class names; set CLASS_NAMES to label detections.")
    log.info("Model ready: %s (%s, %d classes)", detector.name, detector.runtime, len(detector.names))
    return detector


def _reject_lfs_pointer(path: Path) -> None:
    with path.open("rb") as handle:
        head = handle.read(64)
    if head.startswith(b"version https://git-lfs"):
        raise ModelUnavailable(
            f"{path.name} is a Git LFS pointer, not the real model. Commit the model without LFS "
            "(see backend/models/README.md) or host it and set MODEL_URL."
        )
