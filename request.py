"""Validate a job's input and turn it into plain generation settings."""

import base64
import io
import math
import random
from dataclasses import dataclass, field

from PIL import Image

MAX_SEED = 2**31 - 1
MAX_IMAGES = 3
MIN_SIDE, MAX_SIDE = 256, 1344


@dataclass
class ImageRequest:
    prompt: str
    width: int
    height: int
    seed: int
    images: list = field(default_factory=list)


def _side(value, name):
    if not isinstance(value, int) or isinstance(value, bool):
        raise ValueError(f"{name} must be a whole number")
    if not MIN_SIDE <= value <= MAX_SIDE or value % 16:
        raise ValueError(f"{name} must be {MIN_SIDE}-{MAX_SIDE} and a multiple of 16")
    return value


def _decode_image(data, width, height):
    """Decode a base64 image and shrink it to about the output's pixel count."""
    raw = base64.b64decode(data.split(",", 1)[-1])
    image = Image.open(io.BytesIO(raw)).convert("RGB")
    scale = min(1.0, math.sqrt(width * height / (image.width * image.height)))
    if scale < 1.0:
        size = (max(256, int(image.width * scale)), max(256, int(image.height * scale)))
        image = image.resize(size, Image.LANCZOS)
    return image


def parse(data):
    prompt = data.get("prompt")
    if not isinstance(prompt, str) or not prompt.strip():
        raise ValueError("prompt is required")
    width = _side(data.get("width", 512), "width")
    height = _side(data.get("height", 512), "height")
    encoded = data.get("images") or []
    if not isinstance(encoded, list) or len(encoded) > MAX_IMAGES:
        raise ValueError(f"images must be a list of at most {MAX_IMAGES}")
    images = [_decode_image(item, width, height) for item in encoded]
    seed = data.get("seed")
    seed = random.randint(0, MAX_SEED) if seed is None else int(seed) % (MAX_SEED + 1)
    return ImageRequest(prompt.strip(), width, height, seed, images)
