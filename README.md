# Arctic Run

[**Play Arctic Run**](https://realcodebear.github.io/arctic-run/) · [**Explore the wolf model**](https://realcodebear.github.io/arctic-run/wolf.html)

Run with eight Arctic wolves through a snow-covered forest, off a ridge and into a herd of reindeer. This 57-second animation runs in real time in the browser using Three.js and WebGL 2.

![The wolf pack jumping into a sunlit valley above the reindeer](docs/valley.jpg)

## Run locally

Use Node.js 22.14 or later, npm and a browser with WebGL 2.

```sh
git clone https://github.com/realcodebear/arctic-run.git
cd arctic-run
npm ci
npm run dev
```

Open the local URL that Vite prints. The animation starts automatically and loops. Click the scene to turn on sound. Move the pointer or tap to reveal the controls.

## Build for offline playback

Run `npm run build` to create **Arctic Run.html** and **Wolf Viewer.html** in the project folder. Open either file directly in your browser. Each file embeds its dependencies and works offline. The build also writes the web version of the chase to `dist/`.

## Playback controls

| Control | Action |
| --- | --- |
| Space | Pause or resume |
| M or click the image | Toggle sound |
| F | Fullscreen |
| R or Home | Restart |
| Left or right arrow | Seek five seconds |
| Shift and an arrow key | Step by 1/60 second while paused |

## Original model viewer

Open **Wolf Viewer.html** for the standalone viewer, or visit `/wolf.html` with the development server running. The viewer uses the unchanged local copy of `models/wolf.glb` with its 15 animation clips. Select Side view and 0.25× speed to inspect the original gallop. Drag to orbit, right-drag to pan and scroll to zoom. The arrow keys step a frame at a time while the canvas has focus.

## Editing the scene

- `src/shot.js` defines the timeline, travel speed, camera, lighting cues and slope profile.
- `src/animals.js` animates the wolves and reindeer with interpolated poses, instancing, fur and four mesh resolutions.
- `src/pack.js` derives heading, lean and gait from travel along each path. Each wolf jumps from the terrain at the ridge to its own landing point. `src/contacts.js` holds paws on the ground through the stance phase and locates tracks and spray.
- `src/herd.js` sets paths and speed for 1,162 background reindeer and 18 close passes.
- `src/portrait.js` builds the close-up wolf with layered fur, ears, eyelids, eyes, teeth and an articulated jaw.
- `src/world.js`, `src/forest.js` and `src/understory.js` build the snow, mountains, firs, brush and shadow receivers.
- `src/air.js` handles powder, snow crystals and the whiteout. `src/lens.js` renders the glare, halo, motion blur from camera and animal movement, and the POV muzzle.
- `src/main.js` runs the player and adaptive render scale. The URL query `?t=15.9` starts at a chosen second.

## Verification and export

After building, run `npm test` to check herd size, chase spacing, forward movement, offline playback, audio, looping, seeking and resizing. The test and capture scripts use the Mac installation of Chrome by default. Set `CHROME_PATH` to use another local Chrome executable.

With FFmpeg and FFprobe on the path, the following commands render directly from the offline build.

```sh
LOCAL=1 npm run capture -- 4.4 16 30 50
LOCAL=1 npm run capture -- movie "My new cut"
```

Each successful render saves a new MP4 in `preview/stages/`. Choose a unique stage name or omit it for a timestamp. The movie command verifies the frame count and soundtrack before it updates `preview/Arctic Run.mp4` at 1920 × 1080 and 60 fps. Set `WIDTH`, `HEIGHT` and `FPS` to change the export settings. Frames are streamed to FFmpeg. No image sequence is required.

## Source material

The chase was inspired by [Camper’s Arctic wolf clip](https://x.com/camperaigg/status/2131755197949186246). The terrain, vegetation, light, camera, choreography and weather are procedural. The soundtrack in `public/pack.m4a` comes from the reference video. The renderer uses no frames from that video.

The project uses existing wolf and reindeer models with added white fur, revised foot placement and a new antler shape. All assets needed to run and build the scene are included. The optional `tools/bake.mjs` conversion script expects the original rigs at the paths in its `assets` object. The wolf rig is included in `models/wolf.glb`. The reindeer rig is external. Three.js is distributed under the MIT license, included in the standalone files.
