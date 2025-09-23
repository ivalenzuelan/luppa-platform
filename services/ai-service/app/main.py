from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import os

from app.agents.photo_intake_agent import FoundByPhotoInput, FoundByPhotoAgent


PG_DSN = os.getenv("DATABASE_URL", "")

app = FastAPI(title="Luppa AI Service", version="1.0.0")


class FoundByPhotoBody(BaseModel):
    org_id: str
    photo_url: str
    textual_desc: str | None = None
    category: str | None = None
    brand: str | None = None
    model: str | None = None
    color_primary: str | None = None
    found_at_ts: str | None = None
    found_at_place: str | None = None
    serial_plain: str | None = None
    attributes: dict | None = None
    created_by_org_user_id: str | None = None


@app.post("/api/agents/found/by-photo")
def found_by_photo(body: FoundByPhotoBody):
    try:
        if not PG_DSN:
            raise RuntimeError("DATABASE_URL is not configured in environment")
        agent = FoundByPhotoAgent(PG_DSN)
        result = agent.run(FoundByPhotoInput(**body.dict()))
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

