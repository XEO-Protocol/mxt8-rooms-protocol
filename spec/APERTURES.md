# Matching two doorways

**Optional geometry profile `mxt8-aperture/1` · experimental**

A builder can connect a large arch to a smaller doorway while keeping the natural scale of both worlds. Visitors see the far world through the agreed opening. Each owner fills the rest of their frame with local material or animation.

This profile sits inside a compatible [walk-through adapter](WALKTHROUGH.md). The Rooms descriptor version, existing capability identifiers and ordinary HTTPS visit stay unchanged. No renderer, central directory, identity provider or scan format is required by this profile.

## Exchange one measurement per end

Two builders can exchange these small files directly, even before they decide how to host their worlds. Keep them separate from the public place descriptor. Share the minimum coordinates necessary for the adapter. A local coordinate system with its origin at the threshold is fine.

```json
{
  "format": "mxt8-aperture/1",
  "frame": { "x": 0, "y": 1.5, "z": 0, "yaw": 0, "width": 3.2, "height": 3 },
  "profiles": ["rectangle", "vault"]
}
```

Use UTF-8 JSON, unique property names and exactly the fields shown. Values are case-sensitive. The reference CLI accepts regular files up to 8192 bytes. Each frame value must be a finite number. Width and height must be positive. Supply a non-empty array of distinct supported profiles. Reject unknown versions, profiles and fields. Resolve names, links, assets and access through the respective host. A measurement file grants no permissions and cannot supply scripts, shaders, access tokens or asset URLs.

| Quantity | Meaning |
| --- | --- |
| `x, y, z` | Centre of the clear, upright rectangle in metres. The sill is `y − height/2`. |
| `yaw` | Radians around +Y. The local +Z axis points into the room, along `(sin(yaw), 0, cos(yaw))`. Local +X is `(cos(yaw), 0, −sin(yaw))`. |
| `width, height` | Usable dimensions with the door fully open. Leave the frame, hinges and obstructions out of the measurement. |
| `profiles` | `rectangle` accepts square corners. `vault` keeps a flat floor with two circular upper corners. Order has no meaning. |

## Both sides compute the same opening

1. Choose `vault` if both support it. Otherwise choose `rectangle` if both support it. Reject the geometry mode when neither is shared.
2. Set `W` and `H` to the smaller of each dimension independently. Each end uses its own X, Z and yaw. Set the live centre height to its own sill plus `H/2`. The outer architecture stays where it was.
3. Use upper corner radius `R = min(W/2, 0.31 × H)` for a vault and zero for a rectangle. Both lower corners remain square. The inner visible edge and the collision test use this same shape. Mask all exterior pixels locally. Ripples may change colour, intensity or the smaller reveal during opening. They may never grant extra clearance.
4. Keep a fixed visitor envelope per agreement. The default radius `r` is 0.22 m, eye height is 1.70 m and head allowance `h` is 0.14 m. Other values require an explicit agreement on both sides. Tests use the actual eye height at the intersection. Require a finite nonnegative radius and head allowance, nominal eye height above 0.025 m, and a positive central walking lane.
5. For eye height `e` above the sill, require `0.025 ≤ e ≤ H − 0.025` and `e + h < H`. Set `q = max(0, e + h − H + R)`. At that height the permitted centre offset is at most `W/2 − R + sqrt(max(0, R² − q²)) − r` in either direction. Block a negative limit. Test the interpolated plane hit and then the actual landing against the host's collision and access rules.
6. Map position and heading using the [existing floor transform](WALKTHROUGH.md#pairing-two-openings). Preserve pitch and scale. Reverse by swapping the two measurements. Pin this agreement, destination revision and admission to one open pair. Changing them requires closing and pairing again.

## What a match allows

A successful geometry check establishes that a body of the specified size fits. Both operators must separately agree to render, supply a compatible camera and clipping adapter, check visitor access, prepare the receiving scene and confirm the landing. The [shared life cycle](WALKTHROUGH.md#shared-life-cycle) governs late arrivals, membership, expiry and manual closure. A blocked, expired or revoked view must also stop exposing the remote image.

A place can always keep its own engine. For an unsupported optional mode use an explicitly chosen ordinary HTTPS visit where allowed. A required but unsupported mode is unavailable. A view-only preview must be labelled as such. Cross-origin frame exchange, shared authentication and server federation are outside this profile.

## Independent implementation check

Use [arch.json](../examples/apertures/arch.json) and [studio.json](../examples/apertures/studio.json). Run the following offline.

```sh
node bin/mxt8-aperture.mjs examples/apertures/arch.json examples/apertures/studio.json
```

| Check | Expected result |
| --- | --- |
| Chosen shape | Vault, 1.4 m wide by 2.2 m tall, corner radius 0.682 m |
| Live centres | `(0, 1.1, 0)` and `(4, 3.1, 2)`, despite a 2 m floor difference |
| Allowed centre offsets at default eye height | Approximately ±0.399199 m. At 0.44 m the vault blocks passage. Rectangle alone allows 0.48 m. |
| Segment `(0.25, 1.7, 0.15)` to `(0.25, 1.7, −0.1)` | Arrive at `(4.1, 3.7, 2.25)`. Add 3π/2 to yaw, preserve pitch. |
| Reverse to `(3.85, 3.7, 2.25)` | Back at `(0.25, 1.7, 0.15)` with the original orientation modulo 2π. |

Compare floating point results with a tolerance appropriate for your engine. The [tests](../test/aperture.test.mjs) also cover rejected offers, partial visibility, viewport clipping and cancellation. Use the [creator guide](../portals/BUBBLE.md) to try the two-studio example or a captured place.
