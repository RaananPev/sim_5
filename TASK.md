# Camera Zone Editor

> Practice exercise. Not an official NoTraffic test.

A traffic camera looks at an intersection. Before the system can count cars,
an engineer has to mark the areas that matter: a lane, a crosswalk, a
waiting area. Each area is a closed shape with any number of corners.

Build a web application, with a server and a user interface, that lets the
engineer mark these areas on the camera picture and manage them.

## What the engineer can do

- See the camera picture. Use `https://picsum.photos/1920/1080` as a stand-in.
- Mark an area by clicking its corners on the picture, and give it a name
  and a kind: `lane`, `crosswalk` or `waiting_area`.
- See every saved area drawn in its exact place on the picture. Each kind
  has its own color.
- See the areas in a list, and remove one that is no longer needed.
- Come back tomorrow, after the server was restarted, and find everything
  as it was.

## What the server provides

Three operations: add an area, get all areas, remove an area. Other systems
will read the areas too, so the format is fixed:

```json
{
  "id": 7,
  "name": "Left turn lane",
  "kind": "lane",
  "corners": [
    { "x": 120.5, "y": 300 },
    { "x": 480, "y": 310.2 },
    { "x": 450, "y": 620 }
  ]
}
```

- Corners are measured on the original 1920x1080 picture, whatever the size
  of the engineer's screen.
- Two areas cannot have the same name. "Left Lane" and "left lane" count as
  the same name.
- The real system will be slow. To prepare for that, each of the three
  operations must take 5 seconds. Several engineers work at the same time,
  and one must never wait because of another.
- When something in a request is wrong, the answer says what.

## What we expect from the interface

The engineer never has to guess whether something is loading, saved, removed
or failed. Work that took time to draw is not lost because of a failed save.

## Rules

- React for the user interface. Everything else is your choice.
- Submit a Git repository, with instructions for running it and with tests
  for the important parts.
