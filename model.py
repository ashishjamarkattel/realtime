"""Ideogram 4.6 dev with the 2-step LoRA merged in."""

import os

import ideogram_aoti
import torch
from diffusers import Ideogram46Pipeline

REPO_ID = "ideogram-ai/Ideogram-4.6-dev"
NUM_STEPS = 2


def load():
    ideogram_aoti.install_mask_drop()
    pipe = Ideogram46Pipeline.from_pretrained(
        REPO_ID, torch_dtype=torch.bfloat16, token=os.environ.get("HF_TOKEN")
    )
    pipe.load_lora_weights(
        "/lora", weight_name="pytorch_lora_weights.safetensors", adapter_name="dmd2"
    )
    pipe.fuse_lora(components=["transformer"])
    pipe.unload_lora_weights()
    pipe.to("cuda")
    pipe.set_progress_bar_config(disable=True)
    ideogram_aoti.install_text_rows(pipe.transformer)
    return pipe


def generate(pipe, request):
    kwargs = {"reference_images": [request.images]} if request.images else {}
    return pipe(
        prompt=request.prompt,
        width=request.width,
        height=request.height,
        num_inference_steps=NUM_STEPS,
        generator=torch.Generator(device="cuda").manual_seed(request.seed),
        **kwargs,
    ).images[0]
