# Walk-through portals · draft major 1

A visitor can lean to look through an open doorway, walk across the threshold and immediately step back through the same opening. A second visitor with access can follow. Closing a shared pair ends travel in both directions.

This optional capability is part of the Rooms connection protocol. The [two-studio reference](../examples/animated-portals/app.mjs) implements local paired scenes and a one-minute window for one visitor. The shared rules below describe what a multiplayer adapter must also do. There is no general cross-operator live rendering service in this repository.

## Declaring support

Use these entries in the existing descriptor's `capabilities` array if the place offers a compatible adapter.

```json
[
  { "id": "org.mxt8.portal-render", "major": 1, "required": false },
  { "id": "org.mxt8.portal-walkthrough", "major": 1, "required": false }
]
```

A host can label the action **Walk through** only after both endpoints support this version, agree a view and traversal adapter, check access and prepare the receiving scene. A live view alone can be view-only. If the optional capability is unavailable, offer a clearly named user-activated HTTPS visit when allowed. An unsupported required capability blocks that mode. A still image, a fade or a navigation cannot satisfy this capability.

Each operator controls admission, moderation, visibility and the departure animation on their side. A descriptor grants no authority to load code, embed a site, expose a private view, show other visitors or share account data. Use trusted local scenes or a separately reviewed, isolated rendering adapter. Keep untrusted code off authenticated origins. Cross-operator wire transport, identity, voice and avatar delivery are separate agreements.

## Pairing two openings

Builders can exchange the [optional aperture profile](APERTURES.md) for a rectangular or rounded opening. Its data-only measurements, compatibility check and conformance examples work independently of the visual style. The [Bubble guide](../portals/BUBBLE.md) covers masking, cropping and captured rooms.

1. Pin one source and one destination for the lifetime of the opening. Keep the endpoint keys local to the adapter. A physical doorway can be claimed by only one open pair at a time.
2. Supply upright frames in metres with finite `{x, y, z, yaw, width, height}`. The origin is the centre of the usable rectangle. Y is up. Local +Z faces into that room. Yaw is in radians around +Y. Use a rectangle that clears the actual jambs, lintel and arch. The floor is `y - height / 2`.
3. Use the smaller width and height, centred horizontally and bottom-aligned at each floor. Match the visible aperture, clear passage and collision bounds. Preserve the larger architectural surround. Test body radius and head clearance at both ends. Keep the landing and approach free of obstacles and moving leaves. Refuse a pair that cannot provide a safe lane.
4. Transform the viewer from the source floor frame, turn by π radians about +Y, then transform into the destination floor frame. In local coordinates this maps `(x, heightAboveFloor, z)` to `(-x, heightAboveFloor, -z)`. Heading changes by `destination.yaw + π - source.yaw`. Preserve pitch, walking scale and eye height above the floor. Rotate any world-space velocity by the same angle.

## A continuous view and crossing

- While visible, render a live destination from the mapped viewer pose, using the viewer's projection. Clip against the destination opening so the outside of its wall cannot fill the view. Mask to the common aperture. Hide paired surfaces during capture to bound recursion. A host may lower offscreen resolution and refresh rate while distant. Maintain parallax near the threshold.
- Test the movement segment in source-local space from positive depth to zero or negative depth. Interpolate the intersection and check both openings with visitor clearance. A timer, proximity, camera direction or touching a button alone must never trigger free walking. Assisted walking uses the same checks. Ignore teleports and spawn changes.
- Recheck readiness, pair identity, access, remaining time and the actual landing before committing. Transfer control once. Preserve the remaining step and held input, and arm the reverse segment on the destination side. No page load, forced turn, forced close, time extension or second opening is needed. A guided walk may turn the visitor to face the return path after clearing it.
- On rejection, leave the visitor safely on the original side. On loss of access or closure, remove remote views and block further crossings. Preserve an ordinary exit from each room after closure. Offer keyboard and touch travel and respect reduced motion.

## Shared life cycle

The authority assigns an opening identifier, both endpoints, a ready time and an exclusive expiry on one clock. The host chooses the duration. The two-studio example allows three minutes after the four-second reveal. The timing helper retains its 60-second fallback for existing integrations. A receiving client must also have the scene ready. Late joiners use the remaining time. The authority may shorten the window on closure. Reopening creates a fresh identifier.

A multiplayer host must check that each crossing or close refers to the current opening and an authorised participant on one of its sides. Process closing, expiry and transfer atomically. Reject stale, duplicate, premature and expired actions. Publish one room membership per visitor and reconcile lost acknowledgements before retrying. Show only permitted participants through an open pair. Warming a remote scene must never join it as a second visitor. Occupancy and shared presence require a separate host implementation.

## Reference and conformance

- [Frame fit, swept step and timing helpers](../portals/walkthrough.mjs), [coordinate transforms](../portals/portal-math.mjs), [Three.js paired camera](../portals/three/paired-camera.mjs) and [builder guide](../portals/README.md).
- Run `npm test` for different floors, yaw, unequal doors, off-centre and blocked steps, oblique clipping, reversal, expiry and fallback. Run `npm run portals` for the live reference. Hold W into Garage and S back into Summer. The timer keeps counting down and the source effect changes. Repeat with **Walk through** on touch.
- For a multiplayer implementation, open once, let another visitor join late, cross independently, confirm views and counts, close from the far side and retry with the stale opening identifier. Repeat across expiry. Record device, adapter, frame sizes and the supported directions before claiming compatibility.
