# Porto Lucente

Open **Porto Lucente.html** in desktop Chrome or Edge. The entire game runs offline from that file. It needs WebGL 2 with hardware acceleration, a keyboard and a mouse. If graphics fail at launch, follow the help on screen and retry. A temporary graphics interruption pauses the game and opens the pause menu when the browser restores graphics.

## Your first drive

Press **Enter** to start on Corso Lucente. The teal hatchback beside you is yours. Press **E** to get in. Turn onto the coast road, follow the market streets east to the fort or head north to try the mountain switchbacks. All roads and boats are open immediately. There are no missions.

| Input | Action |
| --- | --- |
| W A S D | Walk relative to the camera, or accelerate, steer, brake and reverse |
| Shift | Sprint on foot |
| Space | Jump, apply the handbrake or slow the boat |
| E or F | Enter or leave a stopped vehicle |
| Drag the mouse or hold Q / R | Turn the camera |
| Mouse wheel | Zoom |
| C | Hold to look behind |
| H | Sound the horn |
| M | Open the map, choose a pier, set a route or start an optional drive |
| G | Return on foot to the starter car |
| T | Leave the timed drive or clear navigation |
| Esc or P | Pause, controls, time, weather, audio and graphics |

**Exploration.** The map faces north. The gold arrow is you, P is your parked car and anchors are motorboats. Click the map to set a waypoint or click a landmark name to route to a nearby road. Press M again to return. Boat navigation draws a straight bearing, so steer around headlands. Use M to visit any of five piers. Approach the motorboat, press E and accelerate away from the pier. Slow beside a pier or a sandy beach to step ashore.

**Optional drives.** Choose the Salt circuit, Falco climb, Wine country, Riviera run or Down from the pass on the map. The drive brings your hatchback to the start. Accelerate to start the clock. Follow the cyan line and pass the gates in sequence. Gold marks the finish. A translucent car replays your best drive when you try again. It has no collision body. Public traffic, weather and police remain active. Leaving the car ends the run. Fast travel and new drive starts are locked while wanted.

**Personal records.** Visit the seven mapped landmarks, link clean close passes within seven seconds or slide through a bend with the handbrake. Check your best slide, pass streak, discoveries and drive times on the map. Records, replay samples (up to eight minutes per drive) and preferences are stored locally when the browser permits. Moving the file or changing browsers can change the storage location. Returning to the title or restarting after detention resets traffic, vehicles and position.

**Police.** Keep right and watch the posted limits in km/h. Your car is legal to use. Taking a stopped civilian car triggers a two-star pursuit. Witnessed speeding has a warning period. Dangerous driving, running lights and collisions can escalate the response. Repeated reports of the same incident are grouped. Blue dots are patrols. Officers can leave their cars to detain you. Break line of sight and keep moving away from the last sighting. The dashed orange circle shows the search area. Stay out of sight until the mint escape ring fills. Being seen again resets escape progress.

## Rendering and limits

Potato targets 30 FPS with a 0.87 megapixel budget, 75% population and adaptive resolution. The pause menu offers Potato, Low, Medium, High and Ultra, independent population adjustment from 25% to 150%, a performance readout, time of day and weather. Presets change viewing distance, model detail, sun shadows, water reflections, population and pixel budget. Nearby actors remain when lowering density. Police and collision rules stay active on every setting. Wet roads reduce grip.

The island has 32.2 km of connected roads, 916 exterior building lots and seven major discovery sites. The street graph is hand laid. Procedural models and material atlases give the game a stylised look. The renderer creates nearby building blocks and actors on demand, changes their detail with distance, releases distant assets and batches repeated scenery. Streaming is local and in memory. High and Ultra include planar water reflections near shore. Lighter presets use sky reflections. Buildings are exterior scenery. There is no swimming. Only motorboats are driveable.

Vehicle motion uses a fixed 60 Hz simulation, front and rear tyre forces, grade, grip, side slip, weight transfer and mass-based impact impulses. Collision shapes, pedestrian reactions and vehicle damage are approximations. Cars can queue for extended periods, and actors can clip at close quarters. Dense blocks may briefly hitch as models load. This is a single-player desktop game.

## Development

Use Node.js and npm. Browser tests require installed Chrome.

- `npm ci` installs the pinned Three.js runtime, esbuild bundler and Playwright Core browser driver.
- `npm run build` bundles the source and Three.js licence into the playable file.
- `npm test` checks the world, gameplay, driving, impacts, traffic, police, navigation and optional drives.
- `npm run check` plays the bundle in Chrome and writes screenshots under `checks/`. It includes controlled fixtures for police search, replay persistence, launch failure and graphics recovery.
- `npm run benchmark` measures scripted gameplay with adaptive rendering in headless Chrome. Results in `checks/benchmark.json` include the build hash, renderer, frame times, motion and distance. Startup and menus are excluded. Browser frame rates do not measure physical display presentation.

For unbundled iteration, serve this folder over HTTP on localhost and open index.html. Opening index.html directly from disk redirects to the standalone build. The test harness is exposed only with the #check URL fragment.
