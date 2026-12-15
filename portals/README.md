# Build an animated departure portal

The world the visitor is **leaving** chooses the portal they see. Summer can send someone to Garage through white and cyan liquid glass. Garage can send the same person back through an illustrated green vortex. A single hinged door can use either effect and can point at a different place each time it closes.

<details>
<summary>Watch both original doors open · Summer on the left, Garage on the right</summary>

![Two hinged doors open together. Summer’s white and cyan liquid glass reveals the Garage workbench. Garage’s green illustrated vortex reveals the Summer gallery wall.](departure-portals.gif)

</details>

## Move, choose and cross

The studios use the [shared controls profile](../spec/CONTROLS.md). Run `npm run portals` and open [the preview](http://127.0.0.1:4180/examples/animated-portals/). Use the left stick or W to approach. A switches from jump to choosing a destination when the door is in reach and in view. Press A again to choose in the menu. Let go while the door opens. Press again when **Walk through** appears. Use **Controls** to edit the mapping. On touch, use the two halves of the canvas or the visible door controls. External links always require a separate visit.

## Match openings of different sizes

The [Bubble creator guide](BUBBLE.md) includes a live unequal-door example, an offline fit check, a cropped Three.js view and an optional Gaussian splat adapter. Use [the measurement profile](../spec/APERTURES.md) to implement the same agreement in a different engine.

Choose a **Departure effect** while the demo door is closed. Each selection belongs to the studio you are in. You can also [place a threshold without a door](BUBBLE.md#worlds-without-doors). Sharing a crossing does not require the same artwork, a physical hinge or a particular renderer.

## Run the two originals

Run these commands in the repository root with Node.js 22.13 or newer.

```sh
npm ci --ignore-scripts
npm run portals
```

Open [the local doorway example](http://127.0.0.1:4180/examples/animated-portals/). Select **Open door** in Summer, wait for the opening to settle, then select **Walk through**. The same opening shows Garage’s green return effect. Walk back before the countdown ends. You can also hold W through the opening and S to back through it. To start on the green side, open [the Garage example](http://127.0.0.1:4180/examples/animated-portals/?world=garage). The demo studios use simple geometry so you can lift the portal into a different world without room models or artwork.

Close the same door, select **Riley’s Room 32**, **Shopify Skate** or **Another HTTPS address…**, then open it again. For your own world, paste its public HTTPS address. The centre is a local backdrop for an external destination. The visit button names the destination host and opens its address on the visitor’s click. Close that tab to return. Direct travel works without an MXT8 account or directory listing.

| Departure effect | Code to take into your project |
| --- | --- |
| **Summer · Liquid glass** | [Glass and refraction shader](three/liquid-portal.mjs), [energy ribbons, arcs and projected light](three/portal-energy.mjs), [timing and light intensity](three/portal-energy-state.mjs) |
| **Garage · Green vortex** | [Illustrated ink, lime spirals, ribbons and projected light](three/garage-green-portal.mjs), [colour and motion state](three/garage-portal-style.mjs) |
| **Bubble · Nacre** | [Rounded doorway and animated surround](three/bubble.mjs), [screen crop](three/preview-crop.mjs), [guide](BUBBLE.md) |
| **Bubble · White glow** | [Door-shaped live window with a moving white border](three/bubble-styles.mjs), [preview on both sides](BUBBLE.md#white-glow) |
| **Bubble · Deep space** | [Three layers of stars with parallax](three/bubble-styles.mjs), [preview and setup](BUBBLE.md#deep-space) |
| **Custom · Copper rings** | [Complete single-file effect](../examples/animated-portals/copper-rings.mjs). Select it under **Departure effect** to try it in either studio. |
| **Shared by the originals** | [Preset factories](three/styles.mjs), [hinge, cameras and scene capture](three/renderer.mjs), [HDR bloom](three/portal-bloom.mjs), [reversible sequence](portal-sequence.mjs) |

## Put it on a door you already own

1. **Choose the exit in your world.** Keep the door leaf attached to its side hinge. Leave a real hole in the wall and a clear approach on both sides. In the reference adapter the frame is in metres, Y points up, the centre is halfway up the opening, yaw is in radians and local +Z points into the source room. Put the hinge on the edge and measure the clear opening. Set `swing` in radians to match which way your leaf opens. Frame coordinates and the leaf’s parent are stationary as the leaf swings. The supplied [studios](../examples/animated-portals/studios.mjs) show an actual hinge and frame.
2. **Choose the style in the source world’s code.** The supplied adapter imports `three` (tested with `0.185.0`). With a bundler use a single installed Three.js instance. For browser modules the [example import map](../examples/animated-portals/index.html) maps that name to the locally served build. Copy `portals/` with `runtime/descriptor.mjs` and `runtime/schema.generated.mjs`, preserving their relative paths. Keep the [licence notices](../LICENSE-NOTICE.md) with redistributed code.
3. **Set the destination.** Use `door.connectExternal(descriptor)` for another operator’s site. It validates the descriptor offline and accepts supported `external-web` launches. Use `door.connectScene(key)` only when your own application has explicitly integrated that scene and can supply both door frames. A destination description contains data. Your own code selects the local style, scene loader and renderer.
4. **Open from a visitor control.** Advance the door once per frame. While opening, the leaf, energy and view follow the same progress value. Enable the crossing action only once `door.ready` is true. Call `door.close()` to reverse the animation and remove the visit action immediately. Change the destination when `door.closed` is true.

This is the external-site wiring for an existing Three.js app. `scene`, `renderer`, `camera` and `entranceHinge` are yours. `descriptor` is a parsed place descriptor, such as the [Riley’s fixture](../examples/rileys-room-32.json). The size below matches the example studios.

```js
import { DepartureDoor } from './portals/doorway.mjs';
import { createPortalRenderer, mountDoor } from './portals/three/renderer.mjs';
import { summerLiquid, garageGreen } from './portals/three/styles.mjs';

const door = new DepartureDoor();
door.connectExternal(descriptor);
const graphics = createPortalRenderer(renderer);
const exit = mountDoor({
  scene, hinge: entranceHinge, views: graphics.views,
  frame: { x: 0, y: 1.14, z: 0, yaw: 0, width: 1.32, height: 2.28 },
  style: summerLiquid, // Use garageGreen here for the illustrated exit.
});
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const visit = document.querySelector('#visit');
visit.target = '_blank';
visit.rel = 'noopener noreferrer';
visit.textContent = `Visit ${descriptor.title} (${new URL(descriptor.launch.url).hostname})`;

function syncVisit() {
  visit.hidden = !door.visitURL;
  if (door.visitURL) visit.href = door.visitURL;
  else visit.removeAttribute('href');
}
syncVisit();
document.querySelector('#open').onclick = () => door.open();
document.querySelector('#close').onclick = () => { door.close(); syncVisit(); };

// Call from your existing render loop after updating the visitor camera.
function drawFrame(seconds) {
  const state = exit.update(door.step(seconds, reduce.matches), seconds, !reduce.matches);
  graphics.render(exit, camera, state);
  syncVisit();
}
```

Use a native `<a id="visit">` so keyboard and touch activation open the destination directly. Keep a normal HTTPS link available when JavaScript or WebGL is unavailable. The [working app](../examples/animated-portals/app.mjs) includes the controls, anchor, paired-scene traversal, style selection and cleanup. On world teardown call `exit.dispose()` and `graphics.dispose()`. The scene and physical hinge remain owned by the host.

## Design your world’s signature effect

Start with [Copper rings](../examples/animated-portals/copper-rings.mjs). Copy it into your source world. Swap `style: summerLiquid` above for your imported function, or add the function to `localStyles` in the example and add its option to the HTML selector. You can preview it against either studio and an external link before integrating it into your world.

A style factory receives `{ scene, frame, view, surroundings }`. Return a Three.js `material` and an `update(state, seconds, motion)` method. The adapter draws your material on the fixed opening. The door leaf moves separately. `view` is the current camera view through a trusted paired opening or the locally drawn colour for external travel.

| Part to design | Where to start |
| --- | --- |
| Silhouette | In Copper rings, `length(doorUV)` produces an expanding circle. Try `max(abs(doorUV.x), abs(doorUV.y))` for a square opening. Keep the final centre clear enough to see the way through. |
| Colour and surface | Change the two copper colours, stripe spacing (`32.0`) and rim width in the fragment shader. Sample `view` with projected screen coordinates so the view follows the visitor’s eye. |
| Rhythm | Drive growth from `state.reveal`, light from `state.ignition` and the resting look from `state.settled`. Advance continuous motion only when `motion` is true. Closing runs the same timeline in reverse. |
| Light in the room | Add your own local light or energy meshes. An optional `visuals` group is hidden during scene capture. `setProximity(value)` can fade ribbons near the visitor. Request `captureSurroundings: true` only if you sample the source scene, as Summer’s glass does. An optional `bloom(state)` returns the desired glow strength. |
| Cleanup | Supply `dispose()` for textures, particles and lights you allocate. The mount disposes the returned material and aperture geometry. The renderer owns the two shared view textures. |

The reference opening takes four seconds. The leaf swings in the first 28%, light holds until 35%, ignition runs from 35–44%, the aperture expands from 44–90%, then it settles. At 100% the visitor can cross. A reduced-motion preference takes the door straight to its end state and freezes the circulating patterns. Keep destination, opening and crossing controls usable by keyboard and touch.

**Using a different engine?** Keep the [door state](doorway.mjs), [phase boundaries](portal-sequence.mjs) and visitor action. Map the leaf rotation, reveal and settled values to your own animator, particle system or 2D effect. The direct HTTPS transport and place descriptor work across engines.

## Crossing into another integrated scene

The example renders the other studio with a paired camera while both door leaves are open. It maps the visitor through a 180° turn between floor-aligned frames. The destination camera clips geometry on the near side of its opening. As a result the view moves with the visitor and eye height stays consistent across different door heights.

Read the [walkthrough contract](../spec/WALKTHROUGH.md) before advertising two-way travel. Use [pairOpenings](walkthrough.mjs) to fit unlike openings before mounting the two live surfaces. Each host keeps its own decoration and departure effect. Match both visible surfaces to the fitted frames. The example uses equal frames and a straight lane.

```js
import { pairOpenings, stepThrough, canCross } from './portals/walkthrough.mjs';

// Bind trusted scene keys once while closed, then open from visitor input.
door.connectScene('studio', 'garden');
const pair = pairOpenings(gardenFrame, studioFrame, 0.22);
const reverse = pairOpenings(studioFrame, gardenFrame, 0.22);

function tryStep(previous, next, opening, now, landingClear) {
  if (!door.ready || !canCross(opening, now)) return null;
  const direction = door.destination.key === 'studio' ? pair : reverse;
  const mapped = stepThrough(previous, next, direction);
  if (!mapped || !landingClear(door.destination.key, mapped)) return null;
  // A shared host must commit this crossing at the authority first.
  const sceneKey = door.destination.key;
  door.reverseScene();
  return { sceneKey, pose: mapped };
}
```

Call this on continuous movement. The caller supplies its collision check, keeps the approach blocked until ready and switches control to the returned scene and pose. The [running example](../examples/animated-portals/app.mjs) shows manual movement and touch-assisted travel. Use the same opening times on both sides. Close before retargeting.

Only pass a locally integrated surface as the fourth argument to `graphics.render(exit, camera, state, otherSurface)`. For an independent HTTPS destination, omit that argument. A webpage address alone supplies no remote scene or camera. Each operator chooses their own reciprocal doors and effects.

## Check the handoff

- Open Summer → Garage, then Garage → Summer. Check that the departure effect changes sides and the camera lands inside each room.
- Close the door, retarget it to a gallery, then reopen. Check the displayed hostname, visit, close the destination tab and confirm the source is still there.
- Try the custom style with reduced motion, keyboard and a narrow touch viewport. The plain links in the [example HTML](../examples/animated-portals/index.html) also work with scripting disabled.

You can give this prompt to your agent.

> Read portals/README.md. Use my world’s existing door, make the effect belong to my departure side, and let me retarget the door when it’s closed. Start from the Summer, Garage or Copper rings code. Keep the destination’s HTTPS link usable without 3D, and test opening, crossing, return and reduced motion.
