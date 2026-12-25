# Ideogram 4.6 Dev, 2-step: RunPod Serverless worker

Queue endpoint. Needs `HF_TOKEN` from an account with access to `ideogram-ai/Ideogram-4.6-dev`.

```json
{"input": {"prompt": "a red fox in snow", "width": 512, "height": 512, "seed": 1}}
```

Optional `images`: up to 3 base64 images to edit. Output: `image` (base64 WebP), `seed`, `seconds`.

The model and LoRA use the Ideogram 4.6 Non-Commercial License.

## Web page (`ui/`)

A small CPU-only server that shows the page and passes requests to the Serverless endpoint.
GitHub builds it as `ghcr.io/ashishjamarkattel/realtime-ui:latest` whenever `ui/` changes on `master`.

Run it on a RunPod CPU pod with HTTP port `7860` and these variables:

| Variable | Value |
|---|---|
| `RUNPOD_API_KEY` | Key that may call the endpoint (store it as a RunPod secret) |
| `RUNPOD_ENDPOINT_ID` | ID of the Serverless endpoint |

The page has no login: anyone with its link can use the endpoint. Keep max workers low.
