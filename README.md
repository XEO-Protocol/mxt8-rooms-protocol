# MXT8 Rooms Protocol

A small connection standard for independent virtual places: personal rooms, galleries, businesses, exhibitions, games and experiences that have not been invented yet.

**Link pilot · 28 November 2026.** The working reference connects independent HTTPS places to MXT8. Its first doorway opens Riley’s real Room 32. The local registry supports private drafts, domain verification, link sharing, public discovery and withdrawal. The MXT8 application integration has been exercised locally. Public self-service registration on mxt8.app and agent-based sign-up are future releases.

Give builders and their agents [START-HERE.md](START-HERE.md). The shared protocol covers the doorway. The creator chooses how to build the place.

Start with `npm run pilot`, then open `http://127.0.0.1:4179/places`. [Run the Riley’s gallery and connect your own place](pilot/README.md).

**Build the experience however you like. Implement the connection you need.** There is no mandatory furniture system, game engine, GLB format, room size or interaction model. Riley's galleries and a personal room can join the same network without exposing the same features.

## Two connection levels

| Level | What visitors get | What the creator implements |
| --- | --- | --- |
| Link connection | A verified MXT8 directory/portal destination opens the creator's website; MXT8 retains a return page | An owned HTTPS destination. No shared furniture or account integration |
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

The initial network uses MXT8 for identity, permissions, inventory and Power. Hosting and experience code can be independent. Federated identity servers, multiplayer, marketplaces and payouts are outside the first connection release.
