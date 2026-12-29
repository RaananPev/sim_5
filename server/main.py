import asyncio
import json
import os
import sqlite3
from contextlib import closing
from pathlib import Path
from typing import Annotated, Literal

import fastapi
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, StringConstraints

DB_PATH = os.environ.get("AREAS_DB", Path(__file__).parent / "areas.db")
DELAY_SECONDS = 5
PICTURE_WIDTH = 1920
PICTURE_HEIGHT = 1080
MAX_SQLITE_INTEGER = 2**63 - 1


class Corner(BaseModel):
    x: float = Field(strict=True, ge=0, le=PICTURE_WIDTH)
    y: float = Field(strict=True, ge=0, le=PICTURE_HEIGHT)


class NewArea(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
    kind: Literal["lane", "crosswalk", "waiting_area"]
    corners: list[Corner] = Field(min_length=3)


class Area(NewArea):
    id: int


def connect():
    return closing(sqlite3.connect(DB_PATH))


# name_key is the name with case removed. SQLite's own NOCASE only covers English letters.
with connect() as db, db:
    db.execute(
        """CREATE TABLE IF NOT EXISTS areas (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            name_key TEXT NOT NULL UNIQUE,
            kind TEXT NOT NULL,
            corners TEXT NOT NULL
        )"""
    )


app = FastAPI()


@app.middleware("http")
async def slow(request: Request, call_next):
    """Simulates the real system. Awaiting lets other requests run meanwhile."""
    if request.url.path.startswith("/areas"):
        await asyncio.sleep(DELAY_SECONDS)
    return await call_next(request)


@app.exception_handler(RequestValidationError)
async def explain_invalid_request(request: Request, error: RequestValidationError):
    """Same shape as every other error: {"detail": "what is wrong"}."""
    problems = []
    for problem in error.errors():
        field = ".".join(str(part) for part in problem["loc"][1:])
        problems.append(f"{field}: {problem['msg']}" if field else problem["msg"])
    return JSONResponse({"detail": "; ".join(problems)}, status_code=422)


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
    try:
        with connect() as db, db:
            cursor = db.execute(
                "INSERT INTO areas (name, name_key, kind, corners) VALUES (?, ?, ?, ?)",
                (area.name, area.name.casefold(), area.kind, corners),
            )
    except sqlite3.IntegrityError:
        raise HTTPException(409, f'An area named "{area.name}" already exists')
    return Area(id=cursor.lastrowid, **area.model_dump())


@app.delete("/areas/{id}", status_code=204)
def remove_area(id: Annotated[int, fastapi.Path(ge=1, le=MAX_SQLITE_INTEGER)]) -> None:
    with connect() as db, db:
        cursor = db.execute("DELETE FROM areas WHERE id = ?", (id,))
    if cursor.rowcount == 0:
        raise HTTPException(404, f"Area {id} not found")
