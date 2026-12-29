# Camera Zone Editor

Mark lanes, crosswalks and waiting areas on a camera picture.
Server: Python, FastAPI, SQLite. User interface: React.

## Install

Needs Python 3.10+ and Node.js 22.22.2+ or 24.15+.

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

## Use

1. Click at least 3 corners on the picture. **Clear drawing** removes them all.
2. Enter a name, choose a kind and press **Save**. Saving takes 5 seconds, and you can
   draw and save more areas meanwhile.
3. Saved areas are listed on the right. Point at one to highlight it on the picture, or
   press **Remove**.

If a save fails, the area stays on the picture with a dashed line and shows the reason:

- **Try again** sends it again. If the first try was saved but its answer got lost, the
  area is recognized and shown as saved.
- **Edit** puts it back in the form, for example to change a name that is taken.
- **Discard** drops it from the page. If the server did save it, it appears in the list
  after a refresh and can be removed there.

Refreshing the page loses areas that are not saved yet.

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
