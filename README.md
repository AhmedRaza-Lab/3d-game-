# Mower Rush

Drive through the countryside at your own pace or race five computer-controlled riders. The game runs in a desktop browser using Canvas 2D, without WebGL or a dedicated GPU.

![First-person Free Drive on Timber Run](docs/free.jpg)

## Play locally

Use Node.js 18 or newer with npm. The game has no external runtime dependencies.

```sh
git clone https://github.com/AhmedRaza-Lab/3d-game-.git
cd 3d-game-
npm start
```

Open [the main menu](http://localhost:3000) or go straight to [Timber Run Free Drive](http://localhost:3000/?track=2&mode=free). Set the PORT environment variable to change the port. The server listens on all network interfaces.

| Course | Loop length | Race gates |
| --- | ---: | ---: |
| Fox Ridge | 1.24 km | 13 |
| Dry Creek | 3.00 km | 23 |
| Timber Run | 6.72 km | 42 |

## Free Drive

Choose a course and click **Free Drive**. Explore the meadows and wooded edges, or stay on the gravel. The route loops indefinitely. There are no time limits, opponents, spectators, gates, ramps or race displays. Each landscape has a wooded outer boundary.

For a quiet ride, press **T** for trail following, **H** for a clear view and **M** for wind and birdsong alone.

| Key | Free Drive action |
| --- | --- |
| T | Follow the trail at about 36 km/h. Use a steering key to take over or press T again to coast. |
| G | Hold your current cruising speed, with an 18 km/h minimum. You steer. W or S cancels cruise. |
| H | Hide or show the cockpit |
| M | Mute or restore the engine |
| R | Return to the closest point on the trail |

## Race

![Five AI opponents on Dry Creek](docs/race.jpg)

Pick Rookie, Sport or Expert and click **Start Race**. Hold W through the countdown. Clear all gates in order and cross the finish first. The clock records your time without cutting the race short. Your best time is stored locally for each course and difficulty when browser storage is available.

- Follow a rider within 15 metres above 29 km/h to recharge boost. Pull alongside before boosting so you avoid pushing your rival ahead.
- Each gate gives 18 boost points. Hit a ramp head-on above 22 km/h for another 22. The mower carries its momentum in the air. Grass reduces grip and speed.
- The leaderboard ranks racers by gates cleared, then distance to the next gate. Results show the standings at your finish. Press R to return to the previous gate with a two-second stop.

## Common controls

| Input | Action |
| --- | --- |
| W / S | Accelerate / brake and reverse |
| A / D | Steer left / right |
| Arrow keys | Drive and steer |
| Mouse | Look around independently of steering |
| C | Face forward |
| Space | Hold to check behind you |
| W + Shift | Accelerate with boost |
| P / Escape | Pause and release the mouse |
| Enter | Start or resume |

If pointer lock is unavailable, hold the mouse button and drag to look around.

## How it works

- `public/race.js` defines courses, acceleration, steering, lateral slip, jumps and collision response. `public/trail.js` looks ahead along the trail in either direction.
- `public/pack.js` controls five local rivals. All six vehicles share the same 90 Hz physics. The AI checks traffic, picks passing lines, brakes and uses boost.
- `public/render.js` projects the ground in scanlines on the CPU. `public/world.js` builds the terrain, samples gravel detail and indexes obstacles by location.
- `public/rider.js` uses four camera angles per rider and caches team colors. The scenery and cockpit use photographic-style artwork generated for this game and bundled in `public/assets`. Terrain is flat and distant objects are camera-facing sprites, so some changes of angle are visible at close range.
- `public/game.js` handles controls, engine sounds and timing. `public/ambience.js` synthesizes wind and bird calls with Web Audio.

Browsers may accelerate Canvas when available. Performance depends on CPU speed and browser settings.

## Test and package

Run `npm test` for driving, trail following, drafting, recovery and finish-order tests. Use `npm pack` to build a portable archive. Extract the archive and run `npm start` inside the extracted `package` directory.
