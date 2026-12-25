# Mower Rush

Race a ride-on mower through Fox Ridge. Clear 13 gates in order before the 90-second countdown runs out. The 512 × 512 metre course has six ramps, off-road shortcuts, and enough hay bales to ruin a fast lap.

![First-person view of the Fox Ridge starting straight](docs/race.jpg)

## Play locally

Use Node.js 18 or newer with npm. The game has no external dependencies.

```sh
git clone https://github.com/AhmedRaza-Lab/3d-game-.git
cd 3d-game-
npm start
```

Open [localhost on port 3000](http://localhost:3000) in a desktop browser and click **Start Run**. Set the PORT environment variable to change the port. The server listens on all network interfaces.

## Drive

| Input | Action |
| --- | --- |
| W / S | Accelerate / brake and reverse |
| A / D | Steer left / right |
| Arrow keys | Drive and steer |
| Mouse | Look around independently of steering |
| C | Face forward |
| Shift | Hold for boost |
| R | Recover at the previous gate with a two-second penalty |
| P / Escape | Pause and release the mouse |
| Enter | Start, resume, or retry |

If your browser blocks pointer lock, hold the mouse button and drag to look around. Your fastest finish is saved in local browser storage when available.

Follow the lime marker. Each gate restores 18 boost points. Hit a striped ramp head-on above 22 km/h for 22 more. Steering has less effect in the air. Save boost for straightaways and slow down before the sharp turns.

## How it works

- `public/race.js` defines the route, acceleration, steering, jumps, collision response, and timing.
- `public/world.js` generates terrain textures, scenery, and collision obstacles from a fixed seed.
- `public/render.js` projects the ground one horizontal scanline at a time on the CPU. Nearby texels are blended to smooth the track. The trees, gates, and buildings use depth-sorted camera-facing sprites. The terrain is flat and the cockpit is drawn in layers. This keeps the game light enough for software rendering, with visible simplifications when looking sideways.
- `public/game.js` connects the physics, mouse, keyboard, Web Audio engine tone, and HUD.

The game uses Canvas 2D and requires no WebGL, dedicated GPU, or external asset downloads. Browsers can still accelerate Canvas when available. Performance depends on CPU speed and browser settings.

## Test and package

Run `npm test` for the driving simulation, boost, timeout, and recovery tests. Run `npm pack` to create a portable archive. Extract the archive and run `npm start` inside the extracted `package` directory.
