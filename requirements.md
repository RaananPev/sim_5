# Camera Zone Editor: Requirements

Stack: Python, FastAPI, SQLite, React. Scope: what TASK.md asks for, no add-ons.
Items marked (A) are assumptions, because TASK.md does not cover them.
[V] means implemented and checked in the final review.

## Server

- [V] S1. Three operations:
  - `POST /areas` adds an area and returns it with its `id` (201)
  - `GET /areas` returns all areas (200)
  - `DELETE /areas/{id}` removes an area (204)
- [V] S2. Area format is exactly `{ id, name, kind, corners: [{ x, y }] }`. The server assigns `id`.
- [V] S3. `kind` is `lane`, `crosswalk` or `waiting_area`.
- [V] S4. Corners are in original 1920x1080 picture coordinates; decimals are allowed.
- [V] S5. An area has at least 3 corners and no maximum.
- [V] S6. Corners must be inside the picture: x 0-1920, y 0-1080. Self-crossing shapes are accepted.
- [V] S7. Name is required; surrounding spaces are trimmed. (A)
- [V] S8. Names are unique ignoring case. The database enforces this, so two
  simultaneous saves of the same name cannot both succeed.
- [V] S9. Each operation takes 5 seconds, including requests the server rejects.
- [V] S10. The delay never blocks other requests: many at once still take about 5 seconds each.
- [V] S11. Errors say what is wrong: 422 invalid input, 409 name taken, 404 area not found.
- [V] S12. Areas are stored in a SQLite file and survive a server restart.

## User interface

- [V] U1. Show the camera picture from `https://picsum.photos/1920/1080`. It changes on every load.
- [V] U2. Click on the picture to add corners, then enter a name, choose a kind and save.
- [V] U3. Convert clicks from screen size to original picture coordinates.
- [V] U4. Draw every saved area in its exact place at any screen size, with one color per kind.
- [V] U5. List all areas, each with a remove button.
- [V] U6. Show clear states for loading, saving, removing, success and failure, with the
  server's error message. A failed load must not look like an empty list.
- [V] U7. A failed save keeps the corners, name and kind, so the engineer can retry.
- [V] U8. One slow operation does not block the rest of the interface; new areas can be
  drawn and saved while others are still saving.
- [V] U9. Input the interface can tell is wrong is not sent; the engineer sees why at once.
- [V] U10. Changes made by other engineers appear after a page refresh.
- [V] U11. The picture and the list fit one screen side by side, and each area shows its name.
- [V] U12. The current drawing can be cleared before saving; the name and kind stay.
- [V] U13. A failed area can be tried again, edited or discarded. Trying again recognizes an
  area that was saved although the server's answer got lost.

## Delivery

- [V] D1. Git repository with a README covering install, run and test.
- [V] D2. Tests for the important parts (see Stage 4).

## Stages

### [V] Stage 1: Smallest usable system
Server with add and get, saving to SQLite. Page shows the picture; click corners,
enter name and kind, save, and see the area drawn. The 5-second delay is included.
**Check:** draw an area, save it, restart the server, refresh: it is in the same place.

### [V] Stage 2: Manage areas and validate
Remove operation, list with remove buttons, color per kind, all validation and errors.
**Check:** remove an area; save "Left Lane" then "left lane" and read the error.

### [V] Stage 3: Clear states and safe drafts
Loading, saving, removing and failure states; retry; the draft is kept on failure.
**Check:** stop the server, press save, see the error, start the server, save again.

### [V] Stage 4: Tests and delivery
Server tests: validation, duplicate names (also simultaneous), persistence, 5-second
delay, parallel requests. UI tests: coordinate conversion, draft kept after a failed save.
README with instructions.
**Check:** follow the README from a clean clone; the app runs and all tests pass.
