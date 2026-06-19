# Cube9 — interactive 9×9 Rubik's Cube

A dependency-free, single-page **9×9 Rubik's Cube** you can rotate, scramble,
and drive entirely from algorithm buttons or typed notation. Built on a small
N×N move engine that is verified against the classic cube invariants, so the
buttons do exactly what their notation says.

![scheme: white / yellow / green / blue / orange / red](favicon.svg)

## Features

- **Real 3D cube** rendered with CSS 3D transforms — drag it to look around, or
  toggle auto-spin.
- **Any size**: 2×2, 3×3, 4×4, 5×5, 7×7, 9×9 (defaults to 9×9).
- **Algorithm buttons** for every face (`U D L R F B`) plus whole-cube
  rotations (`x y z`), each with clockwise / prime / double variants.
- **Big-cube turns**: a depth slider + "block (wide)" / "single slice" toggle
  lets the six face buttons drive wide turns (`Rw`, `3Rw`) or inner slices
  (`3R`) on a 9×9.
- **Type any algorithm** in standard WCA notation and run it — or run its
  inverse with one click.
- **Scramble, reset, undo/redo**, adjustable animation speed, and a live move
  history.
- **Preset patterns**: Stripes, Checker, Sexy ×6, Sune (and Superflip /
  Cube-in-cube on 3×3).
- **Keyboard**: press `U D L R F B` (Shift = prime), `x y z` to turn.

## Notation

| Form        | Meaning                                  | Example         |
| ----------- | ---------------------------------------- | --------------- |
| `R`         | outer face, clockwise                    | `R`             |
| `R'` / `R2` | counter-clockwise / 180°                 | `R'`, `R2`      |
| `Rw`, `3Rw` | wide turn of the outer 2 / 3 layers      | `Rw`, `3Rw'`    |
| `3R`        | a single inner slice (layer 3)           | `5R2`           |
| `x y z`     | whole-cube rotation                      | `x`, `y2`, `z'` |

## Files

| File              | Purpose                                              |
| ----------------- | ---------------------------------------------------- |
| `index.html`      | App markup                                           |
| `styles.css`      | Dark theme + CSS 3D cube                             |
| `cube-engine.js`  | Pure N×N cube state + move logic (browser + Node)    |
| `script.js`       | UI: rendering, controls, animation                   |
| `test-engine.js`  | Engine test suite (run with Node)                    |

## Run locally

Plain HTML/CSS/JS — no build step:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Test the engine

```bash
node test-engine.js
```

The suite checks single-move order (4), the classic adjacent-face order
(105), scramble + inverse returning to solved, and rotation/conjugation
identities across 3×3 up to 9×9.
