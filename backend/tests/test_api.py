from __future__ import annotations

import io
import json

from PIL import Image

from .conftest import BOXES, FakeDetector, make_screenshot, png_bytes


def upload(data: bytes, name: str = "landing.png", mime: str = "image/png"):
    return {"file": (name, io.BytesIO(data), mime)}


# -- system ----------------------------------------------------------------------------


def test_health_reports_model(client):
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["model"]["loaded"] is True
    assert body["model"]["classes"] == FakeDetector.names


def test_health_supports_head(client):
    assert client.head("/health").status_code == 200


def test_health_degraded_without_model(client_factory, tmp_path):
    c = client_factory(model_path=str(tmp_path / "missing.onnx"))
    body = c.get("/health").json()
    assert body["status"] == "degraded"
    assert body["model"]["loaded"] is False
    assert "does not exist" in body["model"]["error"]


def test_root_and_docs(client):
    assert client.get("/").json()["health"] == "/health"
    assert client.get("/openapi.json").status_code == 200


# -- /api/detect -----------------------------------------------------------------------


def test_detect_matches_frontend_contract(client, screenshot_png):
    res = client.post("/api/detect", files=upload(screenshot_png))
    assert res.status_code == 200, res.text
    body = res.json()
    det = body["detections"]
    assert det["canvas"] == {"width": 1440, "height": 900}
    assert len(det["elements"]) == len(BOXES)
    first = det["elements"][0]
    assert set(first) >= {"type", "x", "y", "w", "h", "confidence", "text"}
    assert all(isinstance(first[k], (int, float)) for k in ("x", "y", "w", "h"))
    assert body["model"] == "fake.onnx"
    assert res.headers["x-process-time-ms"]


def test_detect_accepts_jpeg_and_rgba(client):
    rgba = Image.new("RGBA", (300, 200), (0, 0, 0, 0))
    assert client.post("/api/detect", files=upload(png_bytes(rgba))).status_code == 200
    jpeg = png_bytes(make_screenshot().resize((720, 450)), "JPEG")
    res = client.post("/api/detect", files=upload(jpeg, "shot.jpg", "image/jpeg"))
    assert res.status_code == 200
    assert res.json()["detections"]["canvas"] == {"width": 720, "height": 450}


def test_detect_rejects_non_image(client):
    res = client.post("/api/detect", files=upload(b"not an image at all", "x.png"))
    assert res.status_code == 400
    assert isinstance(res.json()["detail"], str)


def test_detect_rejects_empty_and_missing_file(client):
    assert client.post("/api/detect", files=upload(b"")).status_code == 400
    res = client.post("/api/detect")
    assert res.status_code == 422
    assert isinstance(res.json()["detail"], str)


def test_detect_rejects_large_upload(client_factory, detector, screenshot_png):
    c = client_factory(detector=detector, max_upload_mb=0.001)
    res = c.post("/api/detect", files=upload(screenshot_png * 2))
    assert res.status_code == 413
    assert "too large" in res.json()["detail"]


def test_detect_rejects_too_many_pixels(client_factory, detector):
    c = client_factory(detector=detector, max_image_pixels=10_000)
    res = c.post("/api/detect", files=upload(png_bytes(Image.new("RGB", (200, 200)))))
    assert res.status_code == 413


def test_detect_without_model_returns_503(client_factory, tmp_path, screenshot_png):
    c = client_factory(model_path=str(tmp_path / "missing.onnx"))
    res = c.post("/api/detect", files=upload(screenshot_png))
    assert res.status_code == 503
    assert "does not exist" in res.json()["detail"]


# -- /api/generate ---------------------------------------------------------------------


def frontend_payload(scale: float = 1.0) -> str:
    """Mirror what src/lib/backendApi.ts sends."""
    elements = [
        {"type": "navbar", "text": "", "confidence": 1, "x": 0, "y": 0, "w": 1440, "h": 72},
        {"type": "text_heading", "text": "Ship <faster> & {better}", "confidence": 0.9, "x": 320, "y": 180, "w": 800, "h": 80},
        {"type": "button", "text": "Get started", "confidence": 0.9, "x": 620, "y": 300, "w": 200, "h": 52},
        {"type": "label", "text": "", "confidence": 0.5, "x": 660, "y": 380, "w": 120, "h": 28},
        {"type": "card", "text": "", "confidence": 0.9, "x": 120, "y": 440, "w": 380, "h": 260},
        {"type": "input", "text": "", "confidence": 0.9, "x": 150, "y": 600, "w": 300, "h": 44},
        {"type": "table", "text": "", "confidence": 0.9, "x": 530, "y": 440, "w": 790, "h": 300},
    ]
    for el in elements:
        for k in ("x", "y", "w", "h"):
            el[k] = round(el[k] * scale)
    return json.dumps({"canvas": {"width": round(1440 * scale), "height": round(900 * scale)}, "elements": elements})


def test_generate_with_frontend_detections(client, detector, screenshot_png):
    res = client.post("/api/generate", files=upload(screenshot_png), data={"detections": frontend_payload()})
    assert res.status_code == 200, res.text
    body = res.json()
    assert detector.calls == 0  # detections were supplied
    assert body["html"].startswith("<!doctype html>")
    assert "<nav" in body["html"] and "<button" in body["html"] and "<table" in body["html"]
    assert "Get started" in body["html"]
    assert "export default function GeneratedPage" in body["react"]
    assert body["detections"]["canvas"] == {"width": 1440, "height": 900}
    assert len(body["detections"]["elements"]) == 7
    assert body["stats"]["rendered"] >= 6


def test_generate_escapes_text(client, screenshot_png):
    res = client.post("/api/generate", files=upload(screenshot_png), data={"detections": frontend_payload()})
    body = res.json()
    assert "Ship &lt;faster&gt; &amp; {better}" in body["html"]
    assert "<faster>" not in body["html"]
    assert '{"Ship <faster> & {better}"}' in body["react"]


def test_generate_scales_detections_from_a_different_canvas(client, screenshot_png):
    res = client.post("/api/generate", files=upload(screenshot_png), data={"detections": frontend_payload(0.5)})
    assert res.status_code == 200
    nav = res.json()["detections"]["elements"][0]
    assert nav["w"] == 1440 and nav["h"] == 72


def test_generate_runs_detection_when_none_supplied(client, detector, screenshot_png):
    res = client.post("/api/generate", files=upload(screenshot_png))
    assert res.status_code == 200
    assert detector.calls == 1
    assert len(res.json()["detections"]["elements"]) == len(BOXES)


def test_generate_rejects_bad_detections(client, screenshot_png):
    res = client.post("/api/generate", files=upload(screenshot_png), data={"detections": "{oops"})
    assert res.status_code == 422
    assert "not valid JSON" in res.json()["detail"]
    bad = json.dumps({"canvas": {"width": 0, "height": 10}, "elements": []})
    res = client.post("/api/generate", files=upload(screenshot_png), data={"detections": bad})
    assert res.status_code == 422
    assert "canvas.width" in res.json()["detail"]


def test_generate_limits_element_count(client_factory, detector, screenshot_png):
    c = client_factory(detector=detector, max_elements=2)
    res = c.post("/api/generate", files=upload(screenshot_png), data={"detections": frontend_payload()})
    assert res.status_code == 422
    assert "Too many elements" in res.json()["detail"]


def test_generate_with_no_elements(client, screenshot_png):
    payload = json.dumps({"canvas": {"width": 1440, "height": 900}, "elements": []})
    res = client.post("/api/generate", files=upload(screenshot_png), data={"detections": payload})
    assert res.status_code == 200
    assert 'class="fs-page"' in res.json()["html"]


# -- cross-cutting ---------------------------------------------------------------------


def test_cors_allows_configured_origin(client):
    res = client.options(
        "/api/detect",
        headers={"Origin": "https://frameshift.vercel.app", "Access-Control-Request-Method": "POST"},
    )
    assert res.status_code == 200
    assert res.headers["access-control-allow-origin"] == "https://frameshift.vercel.app"


def test_cors_blocks_unknown_origin(client):
    res = client.options(
        "/api/detect",
        headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "POST"},
    )
    assert "access-control-allow-origin" not in res.headers


def test_cors_origin_regex(client_factory, detector):
    c = client_factory(detector=detector, cors_origin_regex=r"https://frameshift-.*\.vercel\.app")
    res = c.options(
        "/api/detect",
        headers={"Origin": "https://frameshift-git-main-me.vercel.app", "Access-Control-Request-Method": "POST"},
    )
    assert res.headers["access-control-allow-origin"] == "https://frameshift-git-main-me.vercel.app"


def test_rate_limit(client_factory, detector, screenshot_png):
    c = client_factory(detector=detector, rate_limit_per_minute=2)
    assert c.post("/api/detect", files=upload(screenshot_png)).status_code == 200
    assert c.post("/api/detect", files=upload(screenshot_png)).status_code == 200
    res = c.post("/api/detect", files=upload(screenshot_png))
    assert res.status_code == 429
    assert res.headers["retry-after"]
    assert c.get("/health").status_code == 200  # health is never limited


# -- multi-language generation ---------------------------------------------------------


def test_generate_supports_multiple_frameworks_and_languages(client, screenshot_png):
    for fw, lang, styling, expected_entry, marker in [
        ("react", "ts", "css", "src/GeneratedPage.tsx", "JSX.Element"),
        ("next", "js", "scss", "app/page.jsx", "'use client'"),
        ("vue", "ts", "css", "src/GeneratedPage.vue", '<script setup lang="ts">'),
        ("angular", "ts", "css", "src/generated-page.component.ts", "@Component("),
        ("html", "js", "css", "index.html", "<!doctype html>"),
    ]:
        res = client.post(
            "/api/generate",
            files=upload(screenshot_png),
            data={"detections": frontend_payload(), "framework": fw, "language": lang, "styling": styling},
        )
        assert res.status_code == 200, (fw, res.text)
        body = res.json()
        assert body["entry"] == expected_entry
        assert expected_entry in body["files"]
        assert marker in body["files"][expected_entry]


# -- official auth ---------------------------------------------------------------------


def test_auth_register_login_and_me(client):
    reg = client.post(
        "/api/auth/register",
        json={"name": "Alex Rivera", "email": "Alex@Example.com", "password": "strongpassword123"},
    )
    assert reg.status_code == 200, reg.text
    reg_body = reg.json()
    assert reg_body["user"]["email"] == "alex@example.com"
    assert reg_body["user"]["name"] == "Alex Rivera"
    token = reg_body["token"]

    # Duplicate registration is rejected
    dup = client.post(
        "/api/auth/register",
        json={"name": "Alex", "email": "alex@example.com", "password": "strongpassword123"},
    )
    assert dup.status_code == 409

    # Wrong password is rejected
    bad = client.post("/api/auth/login", json={"email": "alex@example.com", "password": "wrongpassword"})
    assert bad.status_code == 401

    # Valid login succeeds
    ok = client.post("/api/auth/login", json={"email": "alex@example.com", "password": "strongpassword123"})
    assert ok.status_code == 200
    assert ok.json()["user"]["email"] == "alex@example.com"

    # /api/auth/me requires valid bearer token
    assert client.get("/api/auth/me").status_code == 401
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "alex@example.com"
