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

Choose a course and click **Free Drive**. Explore the meadows and wooded edges, or stay on the gravel. The route loops indefinitely. Drive across the grass to explore beyond it. There are no time limits, opponents, spectators, gates, ramps or race displays. Each landscape has a wooded outer boundary.

Timber Run has four winding rivers and four marked hilltop clearings. Dry Creek has three rivers and four clearings. Fox Ridge has two of each. Press **B** for the map. The arrow shows your position and heading. White lines mark the main road, gold sections mark river crossings and dashed lines lead to overlooks. The map leaves the simulation running.

Follow the side paths manually. Hills affect speed, and rain reduces steering grip. Use timber bridges to cross rivers. The mower stops at open water. If you get stuck, press **R** to return to the main trail.

![River seen from the first bridge on Timber Run](docs/river.jpg)

A full day lasts 12 minutes of driving. The drive starts at 4 pm. Clouds and showers come and go, the sun sets and the headlights turn on automatically. You can skip ahead or override the weather. Pausing stops time.

For a quiet ride, press **T** for trail following, **H** for a clear view and **M** for wind and birdsong alone.

| Key | Free Drive action |
| --- | --- |
| B | Open or close the map with local time, altitude and marked overlooks |
| V | Cycle through automatic weather, rain and clear skies |
| N | Advance the clock by three hours |
| T | Follow the trail at about 36 km/h. Use a steering key to take over or press T again to coast. |
| G | Hold your current cruising speed, with an 18 km/h minimum. You steer. W or S cancels cruise. |
| H | Hide or show the cockpit |
| M | Mute or restore the engine |
| R | Return to the closest point on the trail |

![Timber Run exploration map](docs/map.jpg)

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
- `public/terrain.js` builds a one-metre elevation grid shared by Free Drive physics, the camera and the map. `public/countryside.js` places forests, bridge posts and clear paths to viewpoints.
- `public/valley.js` renders Free Drive on the CPU. It samples terrain from near to far, checks tree visibility against terrain depth and draws rippled reflections, rain and changing sky colors. Water is a surface effect. Bridges are raised sections of terrain.
- `public/render.js` retains the faster flat-road renderer for races. `public/world.js` supplies texture data and indexes obstacles by location.
- `public/rider.js` uses four camera angles per rider and caches team colors. The scenery and cockpit use photographic-style artwork generated for this game and bundled in `public/assets`. Trees and distant scenery use camera-facing sprites, so some changes of angle are visible at close range.
- `public/game.js` handles controls, engine sounds and timing. `public/ambience.js` synthesizes wind, rainfall, river noise and bird calls with Web Audio.

Browsers may accelerate Canvas when available. Performance depends on CPU speed and browser settings.

## Test and package

Run `npm test` for driving, trail following, drafting, recovery and finish-order tests. Use `npm pack` to build a portable archive. Extract the archive and run `npm start` inside the extracted `package` directory.
