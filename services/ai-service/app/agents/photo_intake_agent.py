# services/ai-service/app/agents/photo_intake_agent.py
from dataclasses import dataclass
from typing import Any, Dict, Optional
from datetime import datetime
import hashlib
import io

import psycopg2
import psycopg2.extras as pgx
import requests
from PIL import Image

from app.utils.emb_ollama import ollama_embed_text
from app.utils.emb_image import embed_image_from_url
from app.utils.vision_caption import caption_from_url

def _sha256_bytes(b: bytes) -> str:
    return hashlib.sha256(b).hexdigest()

@dataclass
class FoundByPhotoInput:
    org_id: str
    photo_url: str                # either a public URL or a supabase signed URL already
    textual_desc: Optional[str] = None
    category: Optional[str] = None
    brand: Optional[str] = None
    model: Optional[str] = None
    color_primary: Optional[str] = None
    found_at_ts: Optional[str] = None      # ISO timestamp
    found_at_place: Optional[str] = None
    serial_plain: Optional[str] = None     # raw serial (we will hash)
    attributes: Optional[Dict[str, Any]] = None
    created_by_org_user_id: Optional[str] = None  # staff user id (org_user.id), if available

class FoundByPhotoAgent:
    def __init__(self, pg_dsn: str):
        self.pg_dsn = pg_dsn

    def _connect(self):
        return psycopg2.connect(self.pg_dsn)

    def run(self, payload: FoundByPhotoInput) -> Dict[str, Any]:
        # 1) fetch image bytes (for hash + size)
        resp = requests.get(payload.photo_url, timeout=20)
        resp.raise_for_status()
        img_bytes = resp.content
        photo_hash = _sha256_bytes(img_bytes)

        # 2) normalize fields
        brand = (payload.brand or "").strip() or None
        model = (payload.model or "").strip() or None
        color = (payload.color_primary or "").strip() or None
        category = (payload.category or "").strip() or None
        textual_desc = (payload.textual_desc or "").strip() or None
        found_at_place = (payload.found_at_place or "").strip() or None
        serial_hash = None
        if payload.serial_plain:
            s = "".join(filter(str.isalnum, payload.serial_plain)).lower()
            if s:
                serial_hash = psycopg2.Binary(hashlib.sha256(s.encode("utf-8")).digest())

        # 3) auto-caption (if needed) and timestamps
        auto_caption = None
        try:
            auto_caption = caption_from_url(payload.photo_url)
            if not textual_desc and auto_caption:
                textual_desc = auto_caption
            elif textual_desc and auto_caption:
                textual_desc = f"{textual_desc}. {auto_caption}"
        except Exception:
            # captioning is best-effort; ignore failures
            pass

        # timestamps
        found_at_ts = None
        if payload.found_at_ts:
            try:
                found_at_ts = datetime.fromisoformat(payload.found_at_ts.replace("Z","+00:00"))
            except Exception:
                pass
        if not found_at_ts:
            found_at_ts = datetime.utcnow()

        # 4) embeddings (Ollama for text; CLIP util for image)
        text_for_embedding = " ".join(
            x for x in [category, brand, model, color, textual_desc] if x
        )
        text_vec = ollama_embed_text(text_for_embedding)
        image_vec = embed_image_from_url(payload.photo_url)

        # 5) DB writes
        with self._connect() as conn:
            with conn.cursor(cursor_factory=pgx.RealDictCursor) as cur:
                # optional: quick dedupe (same photo hash in the last day)
                cur.execute("""
                    with latest as (
                      select fi.id
                      from public.found_item fi
                      join public.found_item_media fm on fm.item_id = fi.id
                      where fi.org_id = %s
                        and fm.kind = 'photo'
                        and fm.url = %s
                      limit 1
                    )
                    select id from latest
                """, (payload.org_id, payload.photo_url))
                existing = cur.fetchone()
                if existing:
                    item_id = existing["id"]
                else:
                    # create found_item
                    cur.execute("""
                        insert into public.found_item
                          (org_id, storage_id, category, brand, model, color_primary,
                           serial_hash, textual_desc, found_at_ts, found_at_place,
                           status, attributes, created_by)
                        values
                          (%s, null, %s, %s, %s, %s,
                           %s, %s, %s, %s,
                           'stored', coalesce(%s::jsonb, '{}'::jsonb), %s)
                        returning id
                    """, (
                        payload.org_id, category, brand, model, color,
                        serial_hash, textual_desc, found_at_ts, found_at_place,
                        psycopg2.extras.Json(payload.attributes or {}), payload.created_by_org_user_id
                    ))
                    item_id = cur.fetchone()["id"]

                    # media row
                    # (width/height optional; we can detect via PIL)
                    width = height = None
                    try:
                        im = Image.open(io.BytesIO(img_bytes))
                        width, height = im.size
                    except Exception:
                        pass

                    cur.execute("""
                        insert into public.found_item_media
                          (item_id, kind, url, width, height)
                        values
                          (%s, 'photo', %s, %s, %s)
                        returning id
                    """, (item_id, payload.photo_url, width, height))

                # upsert embedding
                cur.execute("""
                    insert into public.found_item_embedding
                      (item_id, text_vec, image_vec)
                    values
                      (%s, %s, %s)
                    on conflict (item_id)
                    do update set
                      text_vec = excluded.text_vec,
                      image_vec = excluded.image_vec,
                      updated_at = now()
                    returning item_id
                """, (item_id, text_vec, image_vec))

                # fetch full item for return
                cur.execute("""
                    select fi.*, fm.url as photo_url
                    from public.found_item fi
                    left join public.found_item_media fm on fm.item_id = fi.id and fm.kind='photo'
                    where fi.id = %s
                    limit 1
                """, (item_id,))
                row = cur.fetchone()

        # 6) lightweight follow-up suggestions
        followups = []
        if not brand: followups.append("Do you recognize the brand or any logo on the item?")
        if not model and category in ("phone","laptop","tablet"): followups.append("Do you know the model or storage capacity?")
        if not color: followups.append("What’s the primary color or any distinctive marks?")
        if not found_at_place: followups.append("Roughly where was it found (e.g., building/room)?")

        return {
            "ok": True,
            "item": row,
            "photo_hash": photo_hash,
            "auto_caption": auto_caption,
            "suggested_questions": followups[:3],
        }
