"""Runs the real server process: the 5-second delay, parallel requests and restarts."""

import os
import socket
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager

import httpx
from conftest import SERVER_DIR

AREA = {
    "name": "Crossing",
    "kind": "crosswalk",
    "corners": [{"x": 1.5, "y": 2}, {"x": 30, "y": 4}, {"x": 5, "y": 60}],
}


@contextmanager
def running_server(db_path):
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        port = probe.getsockname()[1]
    process = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "main:app", "--port", str(port)],
        cwd=SERVER_DIR,
        env={**os.environ, "AREAS_DB": str(db_path)},
    )
    try:
        for _ in range(100):
            with socket.socket() as probe:
                if probe.connect_ex(("127.0.0.1", port)) == 0:
                    break
            time.sleep(0.1)
        else:
            raise RuntimeError("The server did not start")
        with httpx.Client(base_url=f"http://127.0.0.1:{port}", timeout=30) as client:
            yield client
    finally:
        process.terminate()
        process.wait()


def timed(send):
    start = time.monotonic()
    response = send()
    return response.status_code, time.monotonic() - start


def test_every_operation_takes_5_seconds_and_none_waits_for_another(tmp_path):
    with running_server(tmp_path / "areas.db") as client:
        requests = [
            lambda: client.post("/areas", json=AREA),
            lambda: client.post("/areas", json={}),
            lambda: client.delete("/areas/999"),
            *[lambda: client.get("/areas")] * 47,
        ]
        with ThreadPoolExecutor(len(requests)) as pool:
            results = list(pool.map(timed, requests))
    assert [status for status, _ in results] == [201, 422, 404] + [200] * 47
    assert all(5 <= seconds < 7 for _, seconds in results), results


def test_areas_survive_a_server_restart(tmp_path):
    with running_server(tmp_path / "areas.db") as client:
        saved = client.post("/areas", json=AREA).json()
    with running_server(tmp_path / "areas.db") as client:
        assert client.get("/areas").json() == [saved]
