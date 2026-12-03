# Connect your own virtual place

Give this repository to your agent with this prompt:

> Read README.md, AGENTS.md, spec/CORE.md and portals/README.md. Help me connect my virtual place. Preserve my engine and interactions. Give my world one retargetable exit and let me choose Summer liquid glass, Garage green or a departure effect of my own. Produce and validate my descriptor and keep a direct HTTPS link available. If I want an MXT8 listing, take me to the creator dashboard to sign in, verify my domain and choose who can discover it. Test travel through the actual door and report whether my listing is published. I’ll enter account credentials on MXT8.

For the working portal code, start with [Build an animated departure portal](portals/README.md). Run `npm ci --ignore-scripts` and `npm run portals` to try both directions. The guide covers adapting an existing door, designing your own effect and visiting an independently hosted world.

## Implemented now

1. Install dependencies with `npm ci --ignore-scripts`.
2. Copy a descriptor from examples/ and change its slug, title, kind, revision and destination.
3. Use `external-web` for a link to your own HTTPS experience. It requires no MXT8 furniture or media format.
4. Validate with `node bin/mxt8-place.mjs validate /absolute/path/to/place.json`.
5. For a direct door, run `node bin/mxt8-place.mjs direct-portal my-room/place.json` and give the resulting HTML link to the operator of the source world. They choose whether and where to put it. To connect both ways, repeat with the other world's descriptor. The generated link works without JavaScript, a directory or an MXT8 account. A 3D door can offer the same link after the visitor selects it.
6. To join MXT8 discovery, open [Connect your place](https://mxt8.app/places/manage). Sign in or create and verify an account, paste your descriptor, then create a private draft. Add the displayed TXT record at your DNS provider and select **Check DNS record**. Choose **Anyone with the link** or **Public directory**, then select **Publish this revision**. You can withdraw it from the same page.
7. To rehearse that workflow locally, start `npm run pilot` and use `npm run place -- create my-room/place.json`. Follow the [local publication instructions](pilot/README.md).

`connected-web` and `registered-host` examples model future integrations. A descriptor cannot install their services or make the current Mac host serve arbitrary applications.

## Intended connected journey

Build locally → Connect MXT8 → sign in/create account and approve limited access → register a private draft → verify ownership and compatibility → choose audience and hosting → publish → receive a normal MXT8 link.

The agent can prepare the code, descriptor and registration. The user completes account verification, accepts terms and decides the audience/permissions. The service binds any publishing confirmation to the exact revision and hosting choice.

A connection into someone else's place requires that destination's access rules. Adding a portal in a room also requires permission to edit that source room; no automatic backlinks are created.

## Reuse community code deliberately

Choose a project from the separate catalogue, inspect its source, licence, pinned revision, dependency scripts, network use and requested permissions. Test it in an isolated development environment before adopting it. Listing or passing a schema check does not certify the project. An agent should explain what it proposes to install or execute before doing so.

Give your agent the [official GitHub repository](https://github.com/XEO-Protocol/mxt8-rooms-protocol). It can prepare and validate the descriptor and generate the door today. You complete sign-in and publishing on MXT8. Account delegation from inside a chat is a proposed extension.
