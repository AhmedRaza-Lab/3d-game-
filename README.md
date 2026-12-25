# Mower Rush

A first-person mower race against five computer-controlled riders. Start sixth at Fox Ridge, race through all 13 gates in order and cross the finish first. The clock records your time without cutting the race short.

![Five riders on the starting straight at Fox Ridge](docs/race.jpg)

## Play locally

Use Node.js 18 or newer with npm. The game has no external dependencies.

```sh
git clone https://github.com/AhmedRaza-Lab/3d-game-.git
cd 3d-game-
npm start
```

Open [localhost on port 3000](http://localhost:3000) in a desktop browser. Choose **Rookie**, **Sport** or **Expert** and click **Start Race**. Hold W during the countdown to launch on green. Set the PORT environment variable to change the port. The server listens on all network interfaces.

## Controls

| Input | Action |
| --- | --- |
| W / S | Accelerate / brake and reverse |
| A / D | Steer left / right |
| Arrow keys | Drive and steer |
| Mouse | Look around independently of steering |
| C | Face forward |
| Space | Hold to check behind you |
| Shift | Hold for boost |
| R | Recover at the previous gate with a two-second stop |
| P / Escape | Pause, release the mouse and access Restart |
| Enter | Start, resume or retry |

If the browser blocks pointer lock, hold the mouse button and drag to look around. Your personal best for each difficulty is saved locally when browser storage is available.

## Racing tips

- **Draft, then pass.** Follow a rider within 15 metres at more than 29 km/h. Watch for the draft indicator. Your boost recharges by 13 points per second in the slipstream. Pull alongside before boosting to avoid pushing your rival ahead.
- **Plan your jumps.** Each gate gives 18 boost points. Hit one of six striped ramps head-on above 22 km/h for another 22. Steering is weaker in the air. Brake before tight turns.
- **Read the field.** Match the rider's name and color to the leaderboard and minimap. The gate marker shows distance and direction. Drivers rank by gates cleared, then distance to the next gate. The results show the standings at your finish, including the last gate reached by riders still racing.
- **Choose your pace.** Rookie drivers use lower cruising speeds. Sport drivers boost on longer straights. Experts react sooner and take shorter openings. Racing lines and launch timing vary each run.

## How it works

- `public/pack.js` controls the five local AI rivals. They steer toward a racing line, check for traffic ahead, pick a passing side, brake and use boost. All six mowers use the same physics at 90 updates per second. A close finish uses an interpolated crossing time.
- `public/race.js` defines the 512 × 512 metre course, acceleration, steering, jumps, gate checks and obstacle collisions.
- `public/rider.js` draws the riders and mowers from their relative angles. Driver lean, helmets, numbered jerseys, wheels and exhaust effects are drawn using Canvas 2D.
- `public/world.js` generates terrain, obstacles and spectator animations. `public/render.js` projects the ground one scanline at a time on the CPU. Flat terrain and camera-facing scenery keep the workload low, with visible simplifications when looking sideways.
- `public/game.js` handles controls, stereo engine sounds, race timing and the HUD.

This is a single-player race with simulated opponents. It requires no dedicated GPU, WebGL or external asset downloads. Browsers may accelerate Canvas when available. Performance depends on CPU speed and browser settings.

## Test and package

Run `npm test` for the driving, pack, drafting, recovery and finish-order tests. Run `npm pack` to build a portable archive. Extract it and run `npm start` inside the extracted `package` directory.
