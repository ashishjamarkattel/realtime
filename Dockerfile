FROM python:3.12-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends git git-lfs build-essential \
 && rm -rf /var/lib/apt/lists/* \
 && git lfs install

RUN pip install --no-cache-dir torch==2.9.1 torchvision==0.24.1 \
      --index-url https://download.pytorch.org/whl/cu128

# Speed helpers and the diffusers build come from the Space, pinned to a reviewed commit.
ARG SPACE_COMMIT=32f423b8b9be2dcd5c7fcf01c4bb06c2d1be20d3
RUN git clone https://huggingface.co/spaces/linoyts/Ideogram-4.6-Realtime /space \
 && cd /space && git checkout "$SPACE_COMMIT" && git lfs pull \
 && pip install --no-cache-dir -r requirements.txt runpod wheels/*.whl

# The 2-step LoRA is public, so it is stored in the image.
RUN python -c "from huggingface_hub import hf_hub_download; hf_hub_download('linoyts/Ideogram-4.6-dev-DMD2-2steps', 'pytorch_lora_weights.safetensors', local_dir='/lora')"

# Base weights are gated: they load at start from RunPod's model cache or a network volume.
# Set HF_TOKEN in the endpoint settings, never here.
ENV HF_HUB_CACHE=/runpod-volume/huggingface-cache/hub \
    PYTHONPATH=/space \
    PYTHONUNBUFFERED=1

WORKDIR /worker
COPY handler.py model.py request.py ./
CMD ["python", "handler.py"]
