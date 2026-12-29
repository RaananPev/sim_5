import asyncio
import json
import sqlite3
from contextlib import closing
from pathlib import Path
from typing import Literal

from fastapi import Depends, FastAPI
from pydantic import BaseModel

DB_PATH = Path(__file__).parent / "areas.db"
DELAY_SECONDS = 5


class Corner(BaseModel):
    x: float
    y: float


class NewArea(BaseModel):
    name: str
    kind: Literal["lane", "crosswalk", "waiting_area"]
    corners: list[Corner]


class Area(NewArea):
    id: int


def connect():
    return closing(sqlite3.connect(DB_PATH))


with connect() as db, db:
    db.execute(
        """CREATE TABLE IF NOT EXISTS areas (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            kind TEXT NOT NULL,
            corners TEXT NOT NULL
        )"""
    )


async def slow():
    """Simulates the real system. Awaiting lets other requests run meanwhile."""
    await asyncio.sleep(DELAY_SECONDS)


app = FastAPI(dependencies=[Depends(slow)])


# Plain `def` endpoints run in a thread pool, so SQLite never blocks the event loop.
@app.get("/areas")
def get_areas() -> list[Area]:
    with connect() as db:
        rows = db.execute("SELECT id, name, kind, corners FROM areas ORDER BY id").fetchall()
    return [
        Area(id=id, name=name, kind=kind, corners=json.loads(corners))
        for id, name, kind, corners in rows
    ]


@app.post("/areas", status_code=201)
def add_area(area: NewArea) -> Area:
    corners = json.dumps([corner.model_dump() for corner in area.corners])
    with connect() as db, db:
        cursor = db.execute(
            "INSERT INTO areas (name, kind, corners) VALUES (?, ?, ?)",
            (area.name, area.kind, corners),
        )
    return Area(id=cursor.lastrowid, **area.model_dump())
