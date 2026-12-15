# MXT8 Rooms Protocol

**[Avatar SDK preview](spec/AVATAR-SDK.md)** · Connect a Pearl or Orbit, render handholds and show a companion with permission. Includes a local integration check.

A small connection standard for independent virtual places: personal rooms, galleries, businesses, exhibitions, games and experiences that have not been invented yet.

The operator of each world chooses its host, content, visitor rules and moderation. Two operators can connect their worlds directly with ordinary HTTPS doors. MXT8 runs its own rooms and an optional [searchable directory](https://mxt8.app/places). To [list a place](https://mxt8.app/places/manage), verify your MXT8 account and prove control of the destination with a DNS record or a [website file on a supported host](pilot/README.md#verify-and-renew).

Give builders and their agents [START-HERE.md](START-HERE.md). The shared protocol covers the doorway. The creator chooses how to build the place.

Start with a [virtual shop](examples/virtual-shop.json), [game world](examples/game-world.json), [personal space](examples/personal-room.json), [business venue](examples/business-venue.json) or [gallery](examples/gallery.json). Replace the sample details and URL with your own. The `kind` field is open to other types of place.

## Give visitors familiar controls

Try the [optional shared controls](spec/CONTROLS.md) in the two-studio demo. **A jumps on open floor. Face a nearby door and A chooses a destination or walks through the ready opening.** Use the sticks to move and look, Y for Departures and B to back out. The Controls panel supports PlayStation labels, remapping, left-handed play and reduced motion. Visitors can use keyboard or touch instead.

Builders can copy the [two small modules](controls/) into an existing project, change defaults and keep their own game actions. The [game template](examples/game-world.json) shows the optional declaration. A direct door still works without the extension.

## Design conversation in your world

The [chat proposal](spec/CHAT.md) shows how to give orbs speech bubbles and let visitors catch up in a drawer. Public spaces can have a guide. Personal rooms can offer a [Roommate and private Letters](rfcs/0001-roommate.md). Try the offline behaviour with `node --test test/chat.test.mjs`. Operators choose their own services. No live chat service is included.

Try the [travelling Roommate example](spec/COMPANIONS.md) for an owner-led companion with its own avatar. The host can decline companions while admitting the visitor.

## Test visitor continuity locally

Try [one guest visiting and returning](spec/GUEST-VISITS.md) and [travelling together](spec/TOGETHER.md). The test fixtures exercise separate consent for a name, appearance, following and crossing. The two-origin browser test uses pre-paired local sessions. These are experimental examples. Public sign-in, a shared multiplayer service and switching a live visit between devices remain future work.

## Connect different door sizes

Try [Bubble with mismatched doors](portals/BUBBLE.md). Each operator measures their own doorway. The [optional geometry profile](spec/APERTURES.md) gives both builders the same visible opening and walking limits. A local animated surround fills the remaining space. Use the [offline checker](bin/mxt8-aperture.mjs) to compare measurements before integrating your engines. A [captured-room adapter](portals/three/rad-view.mjs) is available for Gaussian splat scenes.

## Build the animated portal

Your world chooses the effect visitors see **when they leave**. The [animated portal builder guide](portals/README.md) includes the original [Summer liquid-glass code](portals/three/liquid-portal.mjs), the [Garage green vortex code](portals/three/garage-green-portal.mjs) and a [small custom effect you can adapt](examples/animated-portals/copper-rings.mjs).

Choose [White glow](portals/BUBBLE.md#white-glow) to echo a smaller doorway inside a larger one, or [Deep space](portals/BUBBLE.md#deep-space) for a window surrounded by faint stars with parallax. Both are optional examples. Your world can also use a [freestanding exit](portals/BUBBLE.md#worlds-without-doors) or a design of your own.

Run `npm ci --ignore-scripts` and `npm run portals`, then open [the two-studio example](http://127.0.0.1:4180/examples/animated-portals/). Open Summer’s door and walk into Garage. The return door stays open with Garage’s own effect. Hold W to cross and S to step back, or use **Walk through** on touch. Close either door to point it at Riley’s Room 32 or Shopify Skate.

The [walkthrough protocol](spec/WALKTHROUGH.md) defines live views, unequal doorway sizes, floor alignment, two-way movement and shared expiry. The [reference adapter](portals/walkthrough.mjs) and studio demo use the same opening for a full minute. The demo runs locally for one visitor.

## Make and share your own designs

Start with a [walkable room or space](https://github.com/XEO-Protocol/mxt8-avatar-protocol/blob/main/designs/SPACE.md), a [visitor avatar](https://github.com/XEO-Protocol/mxt8-avatar-protocol/blob/main/START-HERE.md) or a [departure animation](https://github.com/XEO-Protocol/mxt8-avatar-protocol/blob/main/designs/PORTAL.md). A room operator can adapt [Summer’s liquid glass](portals/three/liquid-portal.mjs), [Rick’s green vortex](portals/three/garage-green-portal.mjs) or [Copper Rings](examples/animated-portals/copper-rings.mjs). Test the trip in both directions. Each side controls its own effect.

Publish the design in your own repository. Include a preview, a pinned revision, credits, a licence and a reduced-motion alternative. The [sharing guide and template](https://github.com/XEO-Protocol/mxt8-avatar-protocol/tree/main/designs) help another builder or agent try it. Hosts choose which designs to review and install. A normal HTTPS door needs no avatar, animation or shared presence service.

## Try the public link pilot

Try the [Summer room](https://mxt8.app/demos/room/). Choose **Explore → Door** and set the entrance to Riley’s Room 32, Shopify Skate or your own HTTPS address. Open the door and walk through. Close it to set another destination. For the local registry, run `npm run pilot` and open `http://127.0.0.1:4179/places`. [Run the gallery example](pilot/README.md).

**Build the experience however you like. Implement the connection you need.** There is no mandatory furniture system, game engine, GLB format, room size or interaction model. Riley's galleries and a personal room can join the same network without exposing the same features.

## Ways to connect

| Level | What visitors get | What the creator implements |
| --- | --- | --- |
| Direct link | An operator’s door opens the destination on its own origin. The source tab stays available for return | An HTTPS destination and a link. Works independently of MXT8 services |
| Optional directory listing | A searchable or link-only MXT8 entry shows the destination and opens its current published revision | A verified account, a descriptor and a DNS or website file check |
| Connected visit (proposed) | A supported handoff can carry narrowly authorised identity and optional capabilities | The visit handshake plus the particular extensions needed |

A live see-through doorway, shared Collection item or AR object is an optional capability with its own adapter and tests. Linking an arbitrary website does not make it render inside a seamless 3D portal.

## Read or validate

- [Builder and agent entry guide](START-HERE.md)
- [Core connection contract](spec/CORE.md)
- [Agent sign-up and connector](spec/AGENT-CONNECTOR.md)
- [Optional capabilities and compatibility](spec/EXTENSIONS.md)
- [Trust boundaries and community separation](spec/TRUST.md)
- [Build sequence and acceptance](ROADMAP.md)
- [Contributing](CONTRIBUTING.md) and [governance](GOVERNANCE.md)
- [Code, specification and artwork licensing](LICENSE-NOTICE.md)

```sh
npm ci --ignore-scripts
npm test
npm run validate:examples
node bin/mxt8-place.mjs validate --direct examples/game-world.json
node bin/mxt8-place.mjs direct-portal examples/game-world.json
```

Use Node.js 22.13 or later. Five templates use reserved example domains. The [Riley’s fixture](examples/rileys-room-32.json) points to an existing public gallery. `validate --direct` checks descriptor shape, size, URL form and compatibility with today’s direct doors and directory. `validate` alone also accepts [proposed modes](examples/proposed/) and reports `directPortal` separately. These checks run offline. Verify control, publication and actual travel separately.

With Chrome installed, `npm run test:browser` checks the studio doors, simulated controller and touch input, two local guest origins and the creator forms with a simulated account and verification file. Set `CHROME_PATH` to use a particular Chromium executable.

## How this brings MXT8 together

| System | Responsibility |
| --- | --- |
| Connection protocol | Identify and register places, resolve a visit, negotiate capabilities, enter and return |
| Existing MXT8 account services | Account identity, ownership, audience and individually approved access |
| Storage | Capacity and lifecycle of files actually stored by MXT8 |
| Portal Power | Disclosed attributable MXT8 services; direct self-hosted delivery uses 0 Power |
| Hosting adapters | Existing cloud routes, registered direct hosts and later explicitly chosen hybrid/relay routes |
| AR / Reality-to-Rooms | Optional access to the same authorised object versions; capture, quality, crafting and placement stay separate |
| MCP (proposed) | Delegated tools for an agent to connect and manage a place on the user's behalf |

MCP is an agent-facing adapter to this contract. A normal web or native client can use the same underlying connection service.

## Community arrangement

This repository is the small, maintained protocol and reference implementation. A **separate community catalogue** links to independently owned repositories containing interactive objects, controllers, engines, templates and experiments. Community code can be adopted voluntarily; catalogue inclusion never installs it or promotes it to official MXT8 code.

An operator can use direct portals without an MXT8 account. Operators who choose MXT8 discovery use its account and publication controls. Storage, inventory, paid services and delegated agent access each have separate permissions.
