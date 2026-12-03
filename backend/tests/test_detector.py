from __future__ import annotations

import sys
import types
from pathlib import Path

import numpy as np
import onnx
import pytest
from onnx import TensorProto, helper, numpy_helper
from PIL import Image

from app.config import Settings
from app.detector import (
    ModelUnavailable,
    OnnxDetector,
    UltralyticsDetector,
    decode_output,
    load_detector,
    nms,
    parse_names,
)

NAMES = {0: "button", 1: "card", 2: "navbar"}


def build_onnx(path: Path, output: np.ndarray, metadata: dict[str, str], size: int = 640) -> Path:
    """A model that ignores its input and returns `output` (input still participates in the graph)."""
    const = numpy_helper.from_array(output.astype(np.float32), "raw")
    nodes = [
        helper.make_node("ReduceMean", ["images"], ["mean"], keepdims=0),
        helper.make_node("Mul", ["mean", "zero"], ["nothing"]),
        helper.make_node("Add", ["raw", "nothing"], ["output0"]),
    ]
    graph = helper.make_graph(
        nodes,
        "fake_yolo",
        [helper.make_tensor_value_info("images", TensorProto.FLOAT, [1, 3, size, size])],
        [helper.make_tensor_value_info("output0", TensorProto.FLOAT, list(output.shape))],
        initializer=[const, numpy_helper.from_array(np.array(0, dtype=np.float32), "zero")],
    )
    model = helper.make_model(graph, opset_imports=[helper.make_opsetid("", 13)])
    model.ir_version = 8
    for key, value in metadata.items():
        entry = model.metadata_props.add()
        entry.key, entry.value = key, value
    onnx.save(model, str(path))
    return path


# Image is 1280x640 -> letterbox ratio 0.5, padding 160px top/bottom in a 640x640 input.
IMAGE = Image.new("RGB", (1280, 640), "white")


def to_input(x1, y1, x2, y2):
    """Original-image xyxy -> letterboxed cx, cy, w, h."""
    return ((x1 + x2) / 4, (y1 + y2) / 4 + 160, (x2 - x1) / 2, (y2 - y1) / 2)


def test_v8_layout_with_nms(tmp_path):
    preds = np.zeros((7, 20), dtype=np.float32)  # 4 + 3 classes, 20 anchors
    for i, (box, cls, score) in enumerate([
        ((540, 150, 740, 250), 0, 0.92),
        ((545, 152, 742, 252), 0, 0.80),  # duplicate -> suppressed
        ((100, 300, 500, 600), 1, 0.70),
        ((0, 0, 1280, 60), 2, 0.10),  # below threshold
    ]):
        preds[:4, i] = to_input(*box)
        preds[4 + cls, i] = score
    path = build_onnx(tmp_path / "v8.onnx", preds[None], {"names": str(NAMES), "imgsz": "[640, 640]"})
    det = OnnxDetector(path, Settings(conf_threshold=0.25))
    assert det.names == ["button", "card", "navbar"]
    out = det.predict(IMAGE)
    assert [d.label for d in out] == ["button", "card"]
    b = out[0]
    assert (round(b.x1), round(b.y1), round(b.x2), round(b.y2)) == (540, 150, 740, 250)
    assert b.confidence == pytest.approx(0.92)


def test_v5_layout(tmp_path):
    preds = np.zeros((10, 8), dtype=np.float32)  # cx cy w h obj + 3 classes
    preds[0, :4] = to_input(100, 100, 300, 200)
    preds[0, 4] = 0.9
    preds[0, 5 + 2] = 0.9
    path = build_onnx(tmp_path / "v5.onnx", preds[None], {"names": str(NAMES)})
    out = OnnxDetector(path, Settings()).predict(IMAGE)
    assert len(out) == 1 and out[0].label == "navbar"
    assert out[0].confidence == pytest.approx(0.81)
    assert round(out[0].x1) == 100 and round(out[0].y2) == 200


def test_end_to_end_layout(tmp_path):
    preds = np.zeros((300, 6), dtype=np.float32)
    preds[0] = [50, 185, 150, 235, 0.88, 1]  # x1 y1 x2 y2 in input space
    path = build_onnx(tmp_path / "e2e.onnx", preds[None], {"names": str(NAMES), "end2end": "True"})
    out = OnnxDetector(path, Settings()).predict(IMAGE)
    assert len(out) == 1 and out[0].label == "card"
    assert (round(out[0].x1), round(out[0].y1), round(out[0].x2), round(out[0].y2)) == (100, 50, 300, 150)


def test_class_names_override_and_unknown_class(tmp_path):
    preds = np.zeros((7, 12), dtype=np.float32)  # 3 classes, 12 anchors
    preds[:4, 0] = to_input(10, 10, 110, 60)
    preds[5, 0] = 0.9
    path = build_onnx(tmp_path / "plain.onnx", preds[None], {})
    assert OnnxDetector(path, Settings(class_names=["link", "icon", "badge"])).predict(IMAGE)[0].label == "icon"
    assert OnnxDetector(path, Settings()).predict(IMAGE)[0].label == "class_1"


def test_load_detector_finds_model_in_models_dir(tmp_path, monkeypatch):
    preds = np.zeros((7, 4), dtype=np.float32)
    build_onnx(tmp_path / "best.onnx", preds[None], {"names": str(NAMES)})
    monkeypatch.setattr("app.detector.MODELS_DIR", tmp_path)
    det = load_detector(Settings())
    assert det.name == "best.onnx" and det.runtime == "onnxruntime"


def test_missing_model_and_lfs_pointer(tmp_path, monkeypatch):
    monkeypatch.setattr("app.detector.MODELS_DIR", tmp_path)
    with pytest.raises(ModelUnavailable, match="No YOLO model found"):
        load_detector(Settings())
    (tmp_path / "best.onnx").write_text("version https://git-lfs.github.com/spec/v1\noid sha256:abc\nsize 1\n")
    with pytest.raises(ModelUnavailable, match="Git LFS pointer"):
        load_detector(Settings())


def test_pt_without_ultralytics_gives_actionable_error(tmp_path, monkeypatch):
    monkeypatch.setitem(sys.modules, "ultralytics", None)
    with pytest.raises(ModelUnavailable, match="export_onnx"):
        UltralyticsDetector(tmp_path / "best.pt", Settings())


def test_ultralytics_adapter(tmp_path, monkeypatch):
    class FakeBoxes:
        xyxy = np.array([[1, 2, 30, 40]], dtype=np.float32)
        conf = np.array([0.77], dtype=np.float32)
        cls = np.array([1], dtype=np.float32)

    class FakeYOLO:
        names = {0: "button", 1: "card"}

        def __init__(self, path):
            self.path = path

        def predict(self, image, **kwargs):
            assert kwargs["conf"] == 0.25 and kwargs["verbose"] is False
            return [types.SimpleNamespace(boxes=FakeBoxes())]

    monkeypatch.setitem(sys.modules, "ultralytics", types.SimpleNamespace(YOLO=FakeYOLO))
    det = UltralyticsDetector(tmp_path / "best.pt", Settings())
    (out,) = det.predict(IMAGE)
    assert out.label == "card" and out.confidence == pytest.approx(0.77) and out.x2 == 30


def test_parse_names_variants():
    assert parse_names("{0: 'a', 1: 'b'}") == ["a", "b"]
    assert parse_names("['x', 'y']") == ["x", "y"]
    assert parse_names("button, card") == ["button", "card"]
    assert parse_names({1: "b", 0: "a"}) == ["a", "b"]
    assert parse_names(None) == []


def test_nms_is_class_aware():
    boxes = np.array([[0, 0, 10, 10], [1, 1, 10, 10], [0, 0, 10, 10]], dtype=np.float32)
    scores = np.array([0.9, 0.8, 0.7], dtype=np.float32)
    classes = np.array([0, 0, 1])
    assert sorted(nms(boxes, scores, classes, 0.5).tolist()) == [0, 2]


def test_decode_output_rejects_bad_shape():
    with pytest.raises(ValueError):
        decode_output(np.zeros((2, 3, 4, 5)), 3, 0.25)
