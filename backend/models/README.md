# YOLO Model Directory

Place your trained YOLO model here as `best.onnx` (recommended) or `best.pt`.

## Why ONNX is strongly recommended for Render

Render's free tier provides **512 MB RAM**. PyTorch + `ultralytics` exceeds 512 MB RAM on startup, whereas `onnxruntime` uses ~80–150 MB RAM and runs faster on CPU.

### Export `.pt` → `.onnx` locally

```powershell
cd backend
# Install ultralytics locally for exporting
.\.venv\Scripts\python.exe -m pip install -r requirements-torch.txt
.\.venv\Scripts\python.exe scripts/export_onnx.py path/to/your/best.pt
```

This creates `backend/models/best.onnx`.

## How to provide the model on Render (without hitting Git LFS issues)

1. **Recommended (`MODEL_URL`)**: Upload `best.onnx` to a **GitHub Release** (up to 2 GB free, direct download URL) or **Hugging Face**, then set `MODEL_URL` in Render's Environment tab. The backend downloads it automatically on boot.
2. **Direct commit (< 50 MB)**: Note that the root `.gitattributes` tracks `*.onnx` and `*.pt` with Git LFS, and Render does **not** pull Git LFS files by default. If you want to commit a small `.onnx` file directly to Git without LFS, either use `MODEL_URL` (recommended) or check `backend/models/.gitattributes`.

By default, `backend/models/*.pt` and `backend/models/*.onnx` are gitignored so large weights are not accidentally pushed to GitHub.
