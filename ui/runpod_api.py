"""Talk to the RunPod Serverless endpoint and simplify its replies for the page."""

import httpx

import settings

WAIT_MS = 60_000  # below the pod proxy's request limit; slower jobs are polled by the page
WAITING = {"IN_QUEUE", "IN_PROGRESS"}

client = httpx.AsyncClient(
    base_url=f"{settings.RUNPOD_API_BASE}/{settings.RUNPOD_ENDPOINT_ID}/",
    headers={"Authorization": f"Bearer {settings.RUNPOD_API_KEY}"},
    timeout=httpx.Timeout(75, connect=10),
)


class RunpodError(Exception):
    """A message that is safe to show on the page."""


def _simplify(job):
    status = job.get("status")
    if status in WAITING:
        return {"state": "waiting", "id": job["id"], "started": status == "IN_PROGRESS"}
    output = job.get("output")
    if status == "COMPLETED" and isinstance(output, dict) and "image" in output:
        return {"state": "done", **output}
    detail = job.get("error") or (output.get("error") if isinstance(output, dict) else None)
    raise RunpodError(str(detail or f"The job ended as {status}")[:300])


async def _call(method, path, **kwargs):
    try:
        response = await client.request(method, path, **kwargs)
    except httpx.HTTPError as error:
        raise RunpodError("RunPod could not be reached") from error
    if response.status_code in (401, 403):
        raise RunpodError("RunPod rejected the API key")
    if response.status_code == 404:
        raise RunpodError("RunPod could not find the endpoint or job")
    if response.is_error:
        raise RunpodError(f"RunPod returned error {response.status_code}")
    return _simplify(response.json())


async def submit(settings_for_image):
    return await _call("POST", f"runsync?wait={WAIT_MS}", json={"input": settings_for_image})


async def check(job_id):
    return await _call("GET", f"status/{job_id}")
