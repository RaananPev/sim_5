"""Rules of the three operations. The delay is off here; test_live.py covers it."""

from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient

import main

TRIANGLE = [{"x": 120.5, "y": 300}, {"x": 480, "y": 310.2}, {"x": 450, "y": 620}]


def area(**changes):
    return {"name": "Left turn lane", "kind": "lane", "corners": TRIANGLE, **changes}


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr(main, "DELAY_SECONDS", 0)
    with main.connect() as db, db:
        db.execute("DELETE FROM areas")
    with TestClient(main.app) as client:
        yield client


def test_added_area_is_returned_in_the_fixed_format(client):
    response = client.post("/areas", json=area())
    assert response.status_code == 201
    saved = response.json()
    assert saved == {"id": saved["id"], **area()}
    assert client.get("/areas").json() == [saved]


def test_removed_area_is_gone(client):
    id = client.post("/areas", json=area()).json()["id"]
    assert client.delete(f"/areas/{id}").status_code == 204
    assert client.get("/areas").json() == []


def test_removing_an_unknown_area_says_so(client):
    response = client.delete("/areas/999")
    assert response.status_code == 404
    assert response.json() == {"detail": "Area 999 not found"}


@pytest.mark.parametrize(
    "first, second",
    [("Left Lane", "left lane"), ("Left Lane", "  LEFT LANE "), ("École", "éCOLE")],
)
def test_same_name_is_rejected(client, first, second):
    assert client.post("/areas", json=area(name=first)).status_code == 201
    response = client.post("/areas", json=area(name=second))
    assert response.status_code == 409
    assert "already exists" in response.json()["detail"]


def test_simultaneous_saves_of_one_name_store_it_once(client):
    with ThreadPoolExecutor(10) as pool:
        responses = list(pool.map(lambda _: client.post("/areas", json=area()), range(10)))
    assert sorted(r.status_code for r in responses) == [201] + [409] * 9
    assert len(client.get("/areas").json()) == 1


def test_name_can_be_used_again_after_removal(client):
    id = client.post("/areas", json=area()).json()["id"]
    client.delete(f"/areas/{id}")
    assert client.post("/areas", json=area()).status_code == 201


@pytest.mark.parametrize(
    "changes, field",
    [
        ({"name": "   "}, "name"),
        ({"kind": "road"}, "kind"),
        ({"corners": TRIANGLE[:2]}, "corners"),
        ({"corners": [*TRIANGLE, {"x": 1920.1, "y": 0}]}, "corners.3.x"),
        ({"corners": [*TRIANGLE, {"x": 0, "y": -1}]}, "corners.3.y"),
        ({"corners": [*TRIANGLE, {"x": "5", "y": 5}]}, "corners.3.x"),
        ({"corners": [*TRIANGLE, {"x": 5}]}, "corners.3.y"),
    ],
)
def test_invalid_area_is_rejected_and_the_answer_names_the_field(client, changes, field):
    response = client.post("/areas", json=area(**changes))
    assert response.status_code == 422
    assert response.json()["detail"].startswith(f"{field}: ")
    assert client.get("/areas").json() == []


def test_picture_edges_and_crossing_shapes_are_accepted(client):
    bow_tie = [{"x": 0, "y": 0}, {"x": 1920, "y": 1080}, {"x": 1920, "y": 0}, {"x": 0, "y": 1080}]
    assert client.post("/areas", json=area(corners=bow_tie)).status_code == 201
