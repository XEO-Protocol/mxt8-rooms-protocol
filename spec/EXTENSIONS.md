# Optional capabilities and adapters

The connection core imposes no interior design or furniture roles. Extensions add capabilities by choice. Use reverse-domain IDs, a major version and an explicit required/optional declaration.

Examples of proposed MXT8 namespaces:

| Capability | Purpose | Requirement to connect |
| --- | --- | --- |
| [`org.mxt8.controls`](CONTROLS.md) | Familiar actions, editable device bindings and contextual prompts | Optional major 1 draft. Local input only. |
| [`org.mxt8.chat`](CHAT.md) | A shared conversation in one space or personal room, with optional speech bubbles and a history drawer | Optional major 1 proposal. Host decides delivery. |
| [`org.mxt8.roommate`](../rfcs/0001-roommate.md) | Private, owner-authorised assistant in a personal room | Optional major 1 proposal. No grant from a descriptor. |
| [`org.mxt8.companion`](COMPANIONS.md) | An owner-led character can follow with destination approval | Optional major 1 proposal. Appearance only. |
| `org.mxt8.visit-handoff` | Scoped authenticated web visit | Only for connected-web mode |
| `org.mxt8.return` | Visit-bound return control | Part of the connected-web handshake |
| `org.mxt8.portal-render` | Render a compatible live destination through a doorway | Optional; engine adapter required |
| [`org.mxt8.portal-walkthrough`](WALKTHROUGH.md) | Walk through a live paired doorway and back on the same opening, optionally using [shared measurements](APERTURES.md) | Optional major 1 draft, compatible rendering and travel adapters required |
| `org.mxt8.collection-display` | Show a selection of permitted Collection references | Optional |
| `org.mxt8.ar-object` | Resolve an authorised object into a supported AR viewer | Optional |
| `org.mxt8.shared-presence` | A separately approved multi-user presence service | Future; not enabled by the core |

These are draft capabilities. Advertising them creates no network endpoints. Current local shared furniture roles (`collection.shelves`, `board.flat`, `audio.radio`, `audio.records`, `collection.mixtapes`, `display.posters`, `display.favourite`, `companion.dock`) can become one optional adapter family. A gallery's artwork interaction can use another. The existing local gallery adapters already demonstrate why all eight furniture roles cannot be mandatory.

## Connection-level compatibility

The [animated doorway reference](../portals/README.md) implements source-owned effects for external links and a live view between two scenes the operator has integrated in the same renderer. The cross-operator `org.mxt8.portal-render` transport remains a proposal. A change of visual style requires no descriptor capability.

- **Link interoperability:** register and open the destination safely. Works conceptually with any owned HTTPS experience; no account data is automatically shared.
- **Visit interoperability:** standard scoped identity/return handshake.
- **Capability interoperability:** particular object, portal, presence or AR operations pass their versioned contracts.
- **Visual interoperability:** an adapter can render compatible live scene output. It needs performance, lifecycle, collision/crossing and isolation tests of its own.

Do not collapse these into one “MXT8 compatible” badge. Publish the levels and versions actually tested.

An external Unity/WebGL or Babylon experience can connect by link immediately once the connection service exists. It does not need to become a Three.js room. A seamless in-engine portal needs an explicit technical adapter and may only be possible between supported renderer combinations.

## Community extensions

Anyone can propose a namespaced extension in their own repository and submit a catalogue listing. A record includes contract version, implemented adapters, licence, pinned source revision, dependencies, network destinations, permissions, known limitations and a demonstration.

Community code may implement interactive sculpture, a jukebox, a game, an exhibition controller or a new use of space without changing the core. It runs under its operator's responsibility. Reading a catalogue entry never installs the project.

A useful community extension can be proposed for official support through an RFC, tests, scoped review and a maintained release. Contribution does not automatically confer privileged account APIs.

## Version rules

Pin this draft's exact protocol identifier. A stable v1 release will define backward-compatible additions and a retirement window. Capability major versions negotiate separately from the connection version. Unknown optional extensions are ignored without fetching or running anything; required unsupported ones block that mode. A fallback is an explicit alternative chosen by the visitor, never silent privilege expansion.

The existing authoring schemaVersion 1, spatial layouts, native format 2 and host-v1 publication each require an adapter. They are not renamed or merged into this descriptor.

