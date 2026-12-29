# Camera Zone Editor

Mark lanes, crosswalks and waiting areas on a camera picture.
Server: Python, FastAPI, SQLite. User interface: React.

## Install

Needs Python 3.10+ and Node.js 22+.

```
python3 -m venv .venv
.venv/bin/pip install -r server/requirements-dev.txt
cd client && npm install
```

## Run

In two terminals, both starting from the project folder:

```
cd server && ../.venv/bin/uvicorn main:app --port 8000
```

```
cd client && npm run dev
```

Open http://localhost:5173. The picture comes from picsum.photos, so it needs
internet access, and it changes on every load.

Areas are stored in `server/areas.db`. Set `AREAS_DB` to use another file.

## Test

```
cd server && ../.venv/bin/python -m pytest
```

```
cd client && npm test
```

The server tests take about 20 seconds, because some check the real 5-second delay.
They use a temporary database.

## Server operations

| Request | Success | Errors |
| --- | --- | --- |
| `POST /areas` with `name`, `kind`, `corners` | 201 and the saved area | 409 name taken, 422 invalid |
| `GET /areas` | 200 and all areas | |
| `DELETE /areas/{id}` | 204 | 404 not found, 422 invalid id |

Every error is `{ "detail": "what is wrong" }`. Interactive documentation is at
http://localhost:8000/docs. The requirements and assumptions are in
[requirements.md](requirements.md).
