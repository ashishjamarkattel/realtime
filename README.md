# Ideogram 4.6 Dev, 2-step: RunPod Serverless worker

Queue endpoint. Needs `HF_TOKEN` from an account with access to `ideogram-ai/Ideogram-4.6-dev`.

```json
{"input": {"prompt": "a red fox in snow", "width": 512, "height": 512, "seed": 1}}
```

Optional `images`: up to 3 base64 images to edit. Output: `image` (base64 WebP), `seed`, `seconds`.

The model and LoRA use the Ideogram 4.6 Non-Commercial License.
