# services/ai-service/app/utils/llm_ollama.py
import os
import json
import requests
from typing import Any, Dict, List, Optional

OLLAMA = os.getenv("OLLAMA_HOST", "http://localhost:11434")
DEFAULT_MODEL = os.getenv("OLLAMA_CHAT_MODEL", "llama3.1:8b")

def ollama_chat(messages: List[Dict[str, str]], model: Optional[str] = None, options: Optional[Dict[str, Any]] = None) -> str:
    payload = {
        "model": model or DEFAULT_MODEL,
        "messages": messages,
        "stream": False,
        "options": options or {"temperature": 0.2, "num_ctx": 4096},
    }
    r = requests.post(f"{OLLAMA}/api/chat", data=json.dumps(payload), timeout=120)
    r.raise_for_status()
    data = r.json()
    return data.get("message", {}).get("content", "")
