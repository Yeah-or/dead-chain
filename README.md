# Dead Chain

> If it's dead, why are you running?

An endless runner on a tiny graveyard planet. Pip, a cheerful seedling, came to bury a chain, headstone on his back. The chain has other plans.

## Run it

```bash
npm install
npm run dev
```

`npm run build` writes a static site to `dist/`.

## Controls

| | Desktop | Touch |
|---|---|---|
| Steer in any direction | WASD or arrow keys | Drag |
| Jump | Space | Tap |
| Pause | P or Esc | |

## What works

- A real sphere to run on (radius 90 m), with a horizon that hides what's ahead
- Graves, crypts, fences, trees, lanterns, mist, grass that bends around Pip
- 14 open graves marked by light beams visible over the horizon
- Free movement, jumping, sliding around obstacles

## Not built yet

- **The live Injective feed.** The ground pulses on a fixed 0.59 s timer. See `src/heartbeat.js`.
- Characters climbing out of graves, planting the headstone, scoring, death screen, sound

## Code map

| File | What it does |
|---|---|
| `src/main.js` | Game loop, movement, collisions, camera, lights |
| `src/sphere.js` | Terrain height and walking on a sphere |
| `src/world.js` | Places everything on the planet, sky, mist |
| `src/shapes.js` | Prop geometry |
| `src/materials.js` | Shaders: ground, stone, grass |
| `src/pip.js` | Pip's model and animation |
| `src/heartbeat.js` | Block pulse (placeholder timer) |
| `src/input.js` | Keyboard and touch |

All art is generated in code; there are no model or image files.
