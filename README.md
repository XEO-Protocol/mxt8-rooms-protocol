# MXT8 Rooms Protocol

A small connection standard for independent virtual places: personal rooms, galleries, businesses, exhibitions, games and experiences that have not been invented yet.

The operator of each world chooses its host, content, visitor rules and moderation. Two operators can connect their worlds directly with ordinary HTTPS doors. MXT8 runs its own rooms and an optional [searchable directory](https://mxt8.app/places). Builders can [connect a place](https://mxt8.app/places/manage) using a verified MXT8 account and proof of domain control.

Give builders and their agents [START-HERE.md](START-HERE.md). The shared protocol covers the doorway. The creator chooses how to build the place.

## Build the animated portal

Your world chooses the effect visitors see **when they leave**. The [animated portal builder guide](portals/README.md) includes the original [Summer liquid-glass code](portals/three/liquid-portal.mjs), the [Garage green vortex code](portals/three/garage-green-portal.mjs) and a [small custom effect you can adapt](examples/animated-portals/copper-rings.mjs).

Run `npm ci --ignore-scripts` and `npm run portals`, then open [the two-studio example](http://127.0.0.1:4180/examples/animated-portals/). Open Summer’s door and walk into Garage. Open the return door to see Garage’s own effect. Close either door to point it at Riley’s Room 32 or Shopify Skate.

## Try the public link pilot

Try the [Summer room](https://mxt8.app/demos/room/). Choose **Explore → Door** and set the entrance to Riley’s Room 32, Shopify Skate or your own HTTPS address. Open the door and walk through. Close it to set another destination. For the local registry, run `npm run pilot` and open `http://127.0.0.1:4179/places`. [Run the gallery example](pilot/README.md).

**Build the experience however you like. Implement the connection you need.** There is no mandatory furniture system, game engine, GLB format, room size or interaction model. Riley's galleries and a personal room can join the same network without exposing the same features.

## Ways to connect

| Level | What visitors get | What the creator implements |
| --- | --- | --- |
| Direct link | An operator’s door opens the destination on its own origin. The source tab stays available for return | An HTTPS destination and a link. Works independently of MXT8 services |
| Optional directory listing | A searchable or link-only MXT8 entry shows the destination and opens its current published revision | A verified account, a descriptor and DNS control of the destination hostname |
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
node bin/mxt8-place.mjs validate examples/gallery.json
```

The pilot requires Node.js 22.13 or later. The three synthetic examples use reserved documentation domains. The Riley’s fixture opens an existing public gallery. The validator checks descriptor shape, bounded size, HTTPS URL form and protocol consistency. It never opens those URLs. A pass means `offline-descriptor-checks-passed`; it proves neither ownership nor safety, working content, interoperability or publication.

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
