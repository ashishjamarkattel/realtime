"""Read the UI's settings from environment variables, failing early if one is missing."""

import os


def _required(name):
    value = os.environ.get(name, "").strip()
    if not value:
        raise SystemExit(f"Set the {name} environment variable")
    return value


RUNPOD_API_KEY = _required("RUNPOD_API_KEY")
RUNPOD_ENDPOINT_ID = _required("RUNPOD_ENDPOINT_ID")
RUNPOD_API_BASE = os.environ.get("RUNPOD_API_BASE", "https://api.runpod.ai/v2")
