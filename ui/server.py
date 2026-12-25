"""Web server: serves the page and passes image requests on to RunPod Serverless."""

from pathlib import Path as FilePath
from typing import List

from fastapi import FastAPI, Path, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

import runpod_api

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)


class ImageSettings(BaseModel):
    prompt: str = Field(min_length=1, max_length=12_000)
    width: int = Field(ge=256, le=1344, multiple_of=16)
    height: int = Field(ge=256, le=1344, multiple_of=16)
    seed: int = Field(ge=0, lt=2**31)
    images: List[str] = Field(default_factory=list, max_length=3)


@app.exception_handler(runpod_api.RunpodError)
async def show_runpod_error(request: Request, error: runpod_api.RunpodError):
    return JSONResponse({"error": str(error)}, status_code=502)


@app.post("/api/images")
async def create_image(image: ImageSettings):
    return await runpod_api.submit(image.model_dump())


@app.get("/api/images/{job_id}")
async def check_image(job_id: str = Path(pattern=r"^[A-Za-z0-9-]{1,80}$")):
    return await runpod_api.check(job_id)


app.mount("/", StaticFiles(directory=FilePath(__file__).parent / "static", html=True))
