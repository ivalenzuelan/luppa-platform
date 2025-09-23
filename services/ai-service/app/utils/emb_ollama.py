# services/ai-service/app/utils/emb_ollama.py
import os
import json
import requests
from typing import Optional, List

OLLAMA = os.getenv("OLLAMA_HOST", "http://localhost:11434")
EMBED_MODEL = os.getenv("OLLAMA_EMBED_MODEL", "nomic-embed-text")

def ollama_embed_text(text: str, model: Optional[str] = None) -> List[float]:
    payload = {"model": model or EMBED_MODEL, "input": text}
    r = requests.post(f"{OLLAMA}/api/embeddings", data=json.dumps(payload), timeout=60)
    r.raise_for_status()
    vec = r.json().get("embedding")
    if not isinstance(vec, list):
        raise RuntimeError("Invalid embedding response from Ollama")
    return [float(x) for x in vec]
