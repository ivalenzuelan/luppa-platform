import io
from typing import Optional

import requests
from PIL import Image
import torch
from transformers import BlipProcessor, BlipForConditionalGeneration


_BLIP_MODEL_NAME = "Salesforce/blip-image-captioning-large"
_blip_processor: Optional[BlipProcessor] = None
_blip_model: Optional[BlipForConditionalGeneration] = None


def _load_blip():
    global _blip_processor, _blip_model
    if _blip_processor is None or _blip_model is None:
        _blip_processor = BlipProcessor.from_pretrained(_BLIP_MODEL_NAME)
        _blip_model = BlipForConditionalGeneration.from_pretrained(_BLIP_MODEL_NAME)


def caption_from_bytes(img_bytes: bytes, max_new_tokens: int = 32) -> str:
    _load_blip()
    image = Image.open(io.BytesIO(img_bytes)).convert("RGB")
    inputs = _blip_processor(images=image, return_tensors="pt")
    with torch.no_grad():
        out = _blip_model.generate(**inputs, max_new_tokens=max_new_tokens)
    caption = _blip_processor.decode(out[0], skip_special_tokens=True)
    return caption.strip()


def caption_from_url(url: str, timeout: int = 20, max_new_tokens: int = 32) -> str:
    resp = requests.get(url, timeout=timeout)
    resp.raise_for_status()
    return caption_from_bytes(resp.content, max_new_tokens=max_new_tokens)
