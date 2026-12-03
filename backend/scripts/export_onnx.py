"""Export a trained Ultralytics YOLO `.pt` checkpoint to `.onnx` for lightweight deployment.

Usage (requires ultralytics — `pip install -r requirements-torch.txt`):
    python scripts/export_onnx.py path/to/best.pt
    python scripts/export_onnx.py path/to/best.pt --imgsz 640 --out models/best.onnx
"""

from __future__ import annotations

import argparse
import shutil
import sys
from pathlib import Path


def main() -> int:
    parser = argparse.ArgumentParser(description="Export a YOLO .pt model to ONNX for FrameShift.")
    parser.add_argument("model", type=Path, help="Path to your trained .pt file (e.g. best.pt).")
    parser.add_argument("--imgsz", type=int, default=640, help="Inference image size (default: 640).")
    parser.add_argument("--opset", type=int, default=13, help="ONNX opset version (default: 13).")
    parser.add_argument("--half", action="store_true", help="Export FP16 weights (smaller file, slower on some CPUs).")
    parser.add_argument("--simplify", action="store_true", default=True, help="Run onnxsim if installed.")
    parser.add_argument(
        "--out",
        type=Path,
        default=None,
        help="Destination .onnx path (default: backend/models/<stem>.onnx).",
    )
    args = parser.parse_args()

    source = args.model.resolve()
    if not source.is_file():
        print(f"Error: model file not found: {source}", file=sys.stderr)
        return 1

    try:
        from ultralytics import YOLO
    except ImportError:
        print(
            "Error: 'ultralytics' is not installed.\n"
            "Install it in a local environment first:\n"
            "  pip install -r requirements-torch.txt",
            file=sys.stderr,
        )
        return 1

    backend_dir = Path(__file__).resolve().parent.parent
    destination = (args.out or (backend_dir / "models" / f"{source.stem}.onnx")).resolve()
    destination.parent.mkdir(parents=True, exist_ok=True)

    print(f"Loading {source} ...")
    model = YOLO(str(source))
    print(f"Classes ({len(model.names)}): {model.names}")

    exported = Path(
        model.export(
            format="onnx",
            imgsz=args.imgsz,
            opset=args.opset,
            half=args.half,
            simplify=args.simplify,
            dynamic=False,
        )
    ).resolve()

    if exported != destination:
        shutil.move(str(exported), str(destination))

    size_mb = destination.stat().st_size / (1024 * 1024)
    print(f"\nExported ONNX model to: {destination} ({size_mb:.1f} MB)")
    print("Next steps:")
    print("  1. Test locally: uvicorn app.main:app --reload (from backend/)")
    print("  2. Check http://127.0.0.1:8000/health to verify classes and runtime")
    print("  3. For Render deployment, upload best.onnx to a GitHub Release or Hugging Face")
    print("     and set MODEL_URL on Render (or commit it directly if < 50 MB without Git LFS).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
