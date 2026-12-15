# Build a Bubble portal

An arch in a station might be twice as wide as the door of a studio. Both owners keep their architecture. Agree on the opening a visitor can see and walk through. Everything around that opening belongs to the local artist.

| Summer to Garage · larger frame | Garage to Summer · smaller frame |
| --- | --- |
| [![A small rounded window into Garage surrounded by a blue moving film](bubble-wide.jpg)](bubble-wide.jpg) | [![The same passage from Garage looking back at three paintings](bubble-return.jpg)](bubble-return.jpg) |

## Try the example

```sh
npm ci --ignore-scripts
npm test
npm run validate:examples
node bin/mxt8-aperture.mjs examples/apertures/arch.json examples/apertures/studio.json
npm run portals
```

Open [Bubble with unequal doors](http://127.0.0.1:4180/examples/animated-portals/?bubble=1). Summer has a 2.42 × 2.92 m door. Garage has a 1.32 × 2.28 m door. Look through the smaller arch, move sideways with A and D, hold W to enter and S to back out. Try **Walk through** twice on a touch screen. The opening lasts three minutes after the four-second reveal. The timer continues on the other side. The [original studio example](http://127.0.0.1:4180/examples/animated-portals/) lets you change your departure effect.

The sample studios are procedural. They need no scan, directory, account or GPU rental. They share a local renderer and simulate one visitor. For the browser regression, install Chrome or set `CHROME_PATH` to a compatible executable and run `node --test test/browser/portals.test.mjs`.

## White glow

After starting `npm run portals`, open [the two White glow doors](http://127.0.0.1:4180/examples/animated-portals/?bubble=1&effect=door-glow). Select **Open door**. The smaller studio doorway sets the shape of both live windows. A moving band of light follows the edges and fills the unused area of the larger door. The opening clears to the agreed sill as you approach.

| Larger frame looking into Garage | Smaller frame looking back into Summer |
| --- | --- |
| ![A moving upright opening surrounded by white light in the wide door](door-glow.jpg) | ![The same outline set inside a smaller door with a narrow glowing border](door-glow-return.jpg) |

The example uses the existing `rectangle` measurement at both ends. If one opening is wider but shorter, take the smaller **width** and smaller **height** independently. The example keeps the live camera at true scale throughout. A decorative outline never grants extra walking clearance. The vault profile also works with this effect.

## Deep space

Open [Deep space in the larger doorway](http://127.0.0.1:4180/examples/animated-portals/?bubble=1&effect=deep-space) and select **Open door**. Move left and right with A and D. Nearby stars shift against distant ones. Three projected layers give the black surround depth without a sky texture or extra scene render. Only the opening shows the destination.

![An irregular luminous bubble looking into the workshop, with a black star field around it](deep-space.jpg)

Try either effect from the **Departure effect** menu while the door is closed. The other studio keeps its own selection. Both styles honour reduced motion, reuse the cropped camera and keep the same clock on the way back.

In the example code below, import `doorGlow` or `deepSpace` from [bubble-styles.mjs](three/bubble-styles.mjs) and set `style` on just the side you want to change. You can also use the [ready-made JSON recipes and local adapter](https://github.com/XEO-Protocol/mxt8-avatar-protocol/blob/main/designs/PORTAL.md#a-portable-effect-recipe). Install the reviewed factory in your application first. The recipes contain no executable code.

## Worlds without doors

Choose a clear patch of ground, a freestanding gate or another landmark. Measure the upright area you want people to cross. Keep a clear approach and landing at both ends. For the Three.js example you can omit `hinge` entirely. With the setup below, a paired threshold in an open space can use this call in place of the hinged `doorA`.

```js
import { deepSpace, doorGlow } from './portals/three/bubble-styles.mjs';

const doorA = mountDoor({ scene: sceneA, pair: ab, views: graphics.views, style: deepSpace });
const doorB = mountDoor({ scene: sceneB, pair: ba, views: graphics.views, style: doorGlow });
```

Both the presets and the Three.js host are optional. The hosts agree on the usable passage, camera mapping, permission, timing, crossing and return. Each chooses its own visual treatment. To share a design, publish its source and preview with a [design card](https://github.com/XEO-Protocol/mxt8-avatar-protocol/blob/main/designs/README.md). A plain HTTPS visit remains available independently.

## For a builder or an AI agent

> Keep my world in its existing engine. Read spec/WALKTHROUGH.md and spec/APERTURES.md. Measure one usable exit and its landing. Give me a small endpoint JSON and compare it with my neighbour’s file offline. Show the common shape, the blocked edges, the view from each side and a trip back on the same timer. Tell me which parts require an agreement with the other operator. Keep my ordinary HTTPS visit available.

Start with [one endpoint](../examples/apertures/arch.json). Agree with the other operator on a floor, scale, compatible adapters and permission to show the destination. The [geometry profile](../spec/APERTURES.md) contains the equations and expected results for authors using Unity, Godot, Unreal or a custom engine. A geometry match by itself grants no access to either place.

## Add it to an existing Three.js host

Use two trusted scenes with stationary frames. If you use walls, leave a clear opening in each one. `offerA` and `offerB` below are parsed measurements. `sceneA`, `hingeA`, `sceneB`, `hingeB`, the renderer and viewer camera belong to your application. Supply the actual eye and body dimensions of your controller.

```js
import { agreeOpening } from './portals/aperture.mjs';
import { stepThrough, canCross } from './portals/walkthrough.mjs';
import { createPortalRenderer, mountDoor } from './portals/three/renderer.mjs';
import { bubble } from './portals/three/bubble.mjs';

const body = { radius: .22, eye: 1.7, head: .14 };
const ab = agreeOpening(offerA, offerB, body);
const ba = agreeOpening(offerB, offerA, body);
const graphics = createPortalRenderer(renderer);
const common = { style: bubble, views: graphics.views };
const doorA = mountDoor({ ...common, scene: sceneA, hinge: hingeA, pair: ab });
const doorB = mountDoor({ ...common, scene: sceneB, hinge: hingeB, pair: ba });

function draw(side, camera, progress, dt, motion) {
  const [here, there] = side === 'A' ? [doorA, doorB] : [doorB, doorA];
  there.update(progress, dt, motion);
  const state = here.update(progress, dt, motion);
  graphics.render(here, camera, state, there);
}

function proposeStep(side, from, to, window, now, ready, landingClear) {
  if (!ready || !canCross(window, now)) return null;
  const pair = side === 'A' ? ab : ba;
  const next = stepThrough(from, to, pair);
  return next && landingClear(next) ? next : null;
}
```

Call `draw` with a live destination only while the pair is authorised. Use the same progress at both ends and a single server clock for shared openings. The [complete studio example](../examples/animated-portals/app.mjs) includes controls, timing and reversal. Keep the local collision barrier until both adapters are ready. Test each short, continuous segment. Commit a proposed crossing only after the authority accepts the visitor, opening identifier, time and landing. Keep held buttons working after transfer. Reuse the original expiry on return. Dispose both surfaces and the graphics adapter at teardown.

### Keep the border local

`pair.localFrame` covers the complete native opening. `pair.source` bounds the smaller live view. The original Nacre shader aligns both at the sill, calculates the signed distance to a fixed rounded arch and reads the other room only inside it. The opaque film, glints and moving rim outside use local maths. Pausing animation leaves the clear passage unchanged. A creator can change the film without editing the geometry file.

For your own factory, inspect [bubble.mjs](three/bubble.mjs). Honour `frame`, `aperture`, the local mask, `viewRect` and reduced motion before declaring `apertureAware: true`. The host rejects an unmasked factory passed with `pair`. Full rectangular effects still work with `frame` alone. A world can choose a different departure effect from its neighbour when both honour the same agreed shape. Use the [shared preset format](https://github.com/XEO-Protocol/mxt8-avatar-protocol/blob/main/designs/PORTAL.md) only with reviewed local factories.

### Keep the two views in step

Capture the destination for each visible change of viewer pose, lens or viewport. Using the previous frame's texture with the new camera makes the room jump inside the doorway. Reduce the preview resolution if necessary. When the camera is still, a host may reuse a frame briefly while allowing moving visitors to update.

Draw the first arrival frame with the same projection at the threshold. Include the return view if the visitor backs through. Preserve held input and release it on pointer up, cancellation or focus loss. A crossing still needs host approval. Keep background status polls from delaying that decision.

### Crop before rendering

[preview-crop.mjs](three/preview-crop.mjs) projects the common rectangle and clips its edges at the near plane. It returns no target for a hidden rectangle. It adds four pixels of guard space where possible. Round the allocation size to 32-pixel tiles and slide that rectangle by whole pixels. This keeps the buffer stable while you sidestep. The destination pass uses that rectangle. The curved mask runs locally within it. This still renders some pixels in the curved corners.

Apply the crop **after** the floor transform and oblique clip. Remap only X and Y and update the inverse projection. Use `(screenUV − viewRect.xy) / viewRect.zw` to sample the resulting texture. Keep a full-sized local reflection in its original coordinates. Passes for arbitrary custom effects without `viewRect` retain the original full-size behaviour. Expect the biggest saving for a small or partially visible portal, and almost none with the visitor's face in the opening. Count pixels, frame time, asset bytes and resident memory separately.

## Optional captured destination

[rad-view.mjs](three/rad-view.mjs) accepts a reviewed [Gaussian Splat Lite](https://github.com/WilliamLiu-1997/Gaussian-Splat-Lite) installation and a host-selected, same-origin RAD asset. The local capture test used `gaussian-splat-lite@1.11.1` with `three@0.187.0` on WebGL2. Install those together in the receiving application if you use this path. The studio demo has its own Three.js 0.185.0 and no splat dependency. Avoid mixing two Three.js installations inside one renderer.

1. Check the capture rights and keep a credit with the place. Start from your licensed PLY or SPZ. With the selected package installed in the destination, run `./node_modules/.bin/gsl-build-rad room.ply -o room.rad`. Serve the result with HTTP byte-range support and verify a `206` response for a valid range.
2. Survey the actual floor and door in metres. Build a separate collision boundary for furniture, walls and gaps. A scan records appearance. It cannot certify where a visitor can stand.
3. Use an explicit transform and an appropriate device tier. A smaller second capture often saves more bytes than limiting the visible splat count alone. An example conversion with `@playcanvas/splat-transform@3.13.1` is `./node_modules/.bin/splat-transform room.ply --decimate-adaptive 360000 --ply-logit-opacity small.ply` followed by `./node_modules/.bin/gsl-build-rad small.ply --lod-base 2.1 -o small.rad`. Inspect fine detail and change the target for your own source.
4. Prepare the scan offscreen after admission. Do not let a published descriptor choose the URL, redirect, dependency, shader or credentials. Keep third-party code on its own origin behind a separately reviewed adapter. A plain URL only supports a named, visitor-activated visit.

```js
import * as library from 'gaussian-splat-lite';
import { createRadView } from './portals/three/rad-view.mjs';

// localTransform, renderer, scene and receivingCamera are owned by this host.
// revokeView hides the image, blocks new crossings and keeps an ordinary exit.
const scan = createRadView({
  library, renderer, scene, transform: localTransform, compact,
  url: compact ? './small.rad' : './room.rad',
  onFailure: revokeView,
});
try {
  await scan.prepare(receivingCamera);
} catch (error) {
  scan.dispose();
  throw error;
}
const beforePreview = (camera, w, h) => scan.update(camera, true, w, h);
// Supply beforePreview to mountDoor on the receiving side in a shared renderer.
// With separate renderers, call it immediately before the cropped render.
// When this room is active, call scan.update(receivingCamera, false) before drawing.
// Inspect scan.stats() and call scan.dispose() when the host releases the scene.
```

The initial selection budgets are 130,000 splats in a compact preview and 380,000 inside, or 200,000 and 740,000 on larger devices. They constrain selection. A view may still request the whole asset. Cache limits cover the scheduler's tracked data and exclude other scene, browser and driver memory. Warm-up and display budgets need testing on each target device.

## Test before calling a door walkable

- Walk at the centre, at both shoulders and beside the curved edge. Change height and turn the far room 90 degrees. Confirm that the view and the crossing land at the same scale.
- Turn away and confirm the capture counter stops. Resize and rotate mid-view. Verify the side view, near camera, return view and control positions.
- Use two admitted visitors. Open once, follow late, cross independently, then close from the far side. Check that views disappear and that each person occupies exactly one room. Repeat with automatic expiry.
- Interrupt loading, withdraw access and try an unsupported profile. Keep the visitor on a valid side with a clear exit. Measure warm and cold visits on physical devices before promising performance.

This kit supplies geometry, rendering and example movement. Operators still need their own agreement for an isolated live view, session authority and travel between independently hosted applications.
