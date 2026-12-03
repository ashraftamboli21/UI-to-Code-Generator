"""Safe decoding of uploaded images."""

from __future__ import annotations

import io

from fastapi import HTTPException, UploadFile, status
from PIL import Image, ImageOps, UnidentifiedImageError

ALLOWED_FORMATS = {"PNG", "JPEG", "WEBP", "GIF", "BMP"}
CHUNK = 1024 * 1024


async def read_upload(upload: UploadFile, max_bytes: int) -> bytes:
    """Read an upload into memory, refusing anything larger than `max_bytes`."""
    if upload.size is not None and upload.size > max_bytes:
        raise _too_large(max_bytes)
    buffer = bytearray()
    while chunk := await upload.read(CHUNK):
        buffer.extend(chunk)
        if len(buffer) > max_bytes:
            raise _too_large(max_bytes)
    if not buffer:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "The uploaded file is empty.")
    return bytes(buffer)


def decode_image(data: bytes, max_pixels: int) -> Image.Image:
    """Decode bytes into an RGB image with EXIF orientation applied (matching browsers)."""
    Image.MAX_IMAGE_PIXELS = max_pixels
    try:
        with Image.open(io.BytesIO(data)) as probe:
            if probe.format not in ALLOWED_FORMATS:
                raise HTTPException(
                    status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                    f"Unsupported image format {probe.format or 'unknown'}. Use PNG, JPEG, WebP, GIF or BMP.",
                )
            width, height = probe.size
            if width * height > max_pixels:
                raise HTTPException(
                    413,
                    f"Image is {width}Ã—{height}; the limit is {max_pixels:,} pixels.",
                )
            probe.verify()
        image = Image.open(io.BytesIO(data))
        image.seek(0)  # first frame of animated images
        image = ImageOps.exif_transpose(image)
        return _to_rgb(image)
    except HTTPException:
        raise
    except Image.DecompressionBombError as exc:
        raise HTTPException(413, "Image is too large to process.") from exc
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError) as exc:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "Could not read the uploaded file as an image."
        ) from exc


def _to_rgb(image: Image.Image) -> Image.Image:
    if image.mode == "RGB":
        return image.copy()
    if image.mode in {"RGBA", "LA", "PA"} or (image.mode == "P" and "transparency" in image.info):
        rgba = image.convert("RGBA")
        background = Image.new("RGB", rgba.size, (255, 255, 255))
        background.paste(rgba, mask=rgba.getchannel("A"))
        return background
    return image.convert("RGB")


def _too_large(max_bytes: int) -> HTTPException:
    return HTTPException(
        413,
        f"File is too large. The limit is {max_bytes / (1024 * 1024):.0f} MB.",
    )
