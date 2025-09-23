# services/ai-service/app/utils/emb_image.py
import io
import requests
import torch
from PIL import Image
from transformers import CLIPProcessor, CLIPModel

# Load CLIP once at import
_CLIP_MODEL_NAME = "openai/clip-vit-large-patch14"
_clip_model = CLIPModel.from_pretrained(_CLIP_MODEL_NAME)
_clip_proc = CLIPProcessor.from_pretrained(_CLIP_MODEL_NAME)


def embed_image_from_url(url: str) -> list[float]:
    resp = requests.get(url, timeout=20)
    resp.raise_for_status()
    img = Image.open(io.BytesIO(resp.content)).convert("RGB")
    inputs = _clip_proc(images=img, return_tensors="pt")
    with torch.no_grad():
        feats = _clip_model.get_image_features(**inputs)
    feats = torch.nn.functional.normalize(feats, p=2, dim=-1)[0]
    return [float(x) for x in feats.cpu().numpy().tolist()]
