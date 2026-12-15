# Add the Avatar SDK to a connected world

The optional [Avatar SDK preview](https://github.com/XEO-Protocol/mxt8-avatar-protocol/blob/preview/avatar-sdk-20261215/SDK.md) gives builders an animated light, articulated figures and a companion renderer. The plain HTTPS door still works without it. The examples below run on a local machine. They do not expose the fixture as a service.

## Check the two projects together

Clone the two reviewed preview branches into neighbouring directories. Use Node 22.13 or later.

```sh
git clone --branch preview/avatar-sdk-20261215 --single-branch https://github.com/XEO-Protocol/mxt8-avatar-protocol.git
git clone --branch preview/avatar-sdk-20261215 --single-branch https://github.com/XEO-Protocol/mxt8-rooms-protocol.git
cd mxt8-rooms-protocol
npm ci --ignore-scripts
node examples/visits/sdk-check.mjs
```

The [integration check](../examples/visits/sdk-check.mjs) imports the SDK from the neighbouring checkout and uses the Three.js dependency in Rooms. If you keep the SDK somewhere else, supply its trusted local folder as the final argument. That path loads code. Never populate it from a visitor file or place descriptor. Once reviewed, pin the revisions you ship.

The check uses a straight floor and fixed movement samples. It exercises actual meshes, a pair, a third participant, one companion, separately accepted crossings in each direction, a request after expiry, removal, and a separate two-host style projection. It does not model real network timing or a playable group in a deployed room.

## Render the host’s admitted roster

Keep one render entry per person. Keep renderer options under the destination's control.

```js
import { createAvatarSDK } from './avatar-sdk/sdk.mjs';
import { createBodies } from './examples/visits/bodies.mjs';

const sdk = createAvatarSDK(THREE, { face:'miso', finish:'glass' });
const bodies = createBodies({ ...sdk, attach: root => scene.add(root) });
function draw(snapshot, seconds, reducedMotion) {
  bodies.render(snapshot.bodies, seconds, !reducedMotion);
}
function leave() { bodies.dispose(); }
```

The host can use [the lane example](../examples/visits/together.mjs) to obtain body records. Keep its handles, invitation decisions, geometry checks and clock local. The SDK renderer takes a light’s `style` and also understands older `light` snapshot hints. Use `lane.connect({look, style:'orbit'})` to retain an Orbit when the visitor changes formation. The lane sends inside-hand targets when two figures are alongside. The renderer uses the joint names and restores the normal pose after release. The sample lane faces +Z. Supply your own facing, floor placement and collision rules in a different world.

A world can render the same approved look in a different finish. Keep the original so it can be restored after leaving. Never add style, face, actor ID, capabilities, URLs or credentials to the strict [portable profile](https://github.com/XEO-Protocol/mxt8-avatar-protocol/blob/preview/avatar-sdk-20261215/spec/PROFILE.md).

## Travel with a choice

The [host example](../examples/visits/hosts.mjs) starts with name and appearance as separate optional fields. A receiving host can opt into an additional `style` hint. Show the visitor the choice again for each trip.

```js
const choice = {look:true, style:true}; // The visitor explicitly agreed to both.
const share = project(person, choice, ['look','style']);
```

Import `project` from `examples/visits/hosts.mjs`. Only a valid light with both permissions and both supported fields produces the hint. Another host can ignore it. A denied hint leaves the approved tint usable. A denied look shares neither. A direct external link carries no visitor context.

## Share one companion in one room

Use [the owner controller](../examples/visits/companion.mjs) for Follow, Wait and Send home. Give each host visit a fresh object. Keep its name and controller private. The [visibility adapter](../examples/visits/companion-presence.mjs) separately controls which approved visual another visitor can see. Bind the owner and viewer to actual local session objects and the room to the exact instance. The host supplies policy, revision and a monotonic clock.

```js
import { createCompanionPresence } from './examples/visits/companion-presence.mjs';

const presence = createCompanionPresence({mayShow: (owner, room) => room.allows(owner)});
function allow(owner, room, revision, body, consent) {
  return presence.show(owner, {room, revision, body, consent});
}
function visible(owner, room, revision, viewer, viewerRoom) {
  return presence.forViewer(owner, {room, revision, viewer, viewerRoom});
}
```

Project the result as the owning human’s optional `companion` field only on a same-instance roster. Pass `preview:true` to withhold it in a portal view. A host must also exclude these records from doorway and movement feeds. Limit the number on screen, label companions and offer a local hide option. For groups use `controller.body(visit,{people})` to obtain the temporary light before admission. Recheck consent and host policy for changes. Do not recreate a grant every frame.

Call `presence.clear(owner)` on Wait, hide, send home, loss of eligibility, disconnect or before changing side. Discard any cached companion on the viewer. Each grant expires after 15 minutes at most in the example. A new room starts private. A refusal has no effect on a human crossing. A guide such as Iris and a resident such as Rocky belong to their own hosts.

## Keep A predictable

The optional [aim helper](../controls/aim.mjs) computes a centre-ray hit on a rectangular doorway. Supply the local eye position and yaw/pitch in radians, the actual clear frame, a reach in metres and a local visibility test. For a curved frame also test its silhouette. Feed a hit into the [controls resolver](CONTROLS.md) with a fresh opening ID, distance, reach and actual state. Check nearby objects first and recheck the same opening, safe landing and readiness on a fresh press. An earlier selection in a menu is insufficient. Turn away and A is free for the current room’s action or a grounded jump.
