"""RunPod Serverless worker: prompt in, base64 WebP image out."""

import base64
import io
import time

import runpod

import model
import request

PIPE = model.load()  # once per worker, so later jobs skip loading


def handler(job):
    try:
        req = request.parse(job["input"])
    except (ValueError, OSError) as error:
        return {"error": str(error)}
    start = time.perf_counter()
    image = model.generate(PIPE, req)
    seconds = round(time.perf_counter() - start, 3)
    buffer = io.BytesIO()
    image.save(buffer, format="WEBP", quality=90)
    return {
        "image": base64.b64encode(buffer.getvalue()).decode(),
        "format": "webp",
        "seed": req.seed,
        "seconds": seconds,
    }


if __name__ == "__main__":
    runpod.serverless.start({"handler": handler})
