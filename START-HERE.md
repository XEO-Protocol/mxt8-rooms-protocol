# Connect your own virtual place

Give this repository to your agent with this prompt:

> Read README.md, AGENTS.md and spec/CORE.md. Help me connect my existing or new virtual place to MXT8. Preserve my choice of engine and interaction design. Begin with the simplest connection level that meets my needs; do not add furniture roles, account data or payments unless required. Produce a connection descriptor and validate it locally. List any optional capability adapters still needed. Only claim live connection after the real MXT8 service accepts it. If an operational connector is available, let me sign in and approve its scope on MXT8; never request credentials in this conversation.

## Implemented now

1. Install dependencies with `npm ci --ignore-scripts`.
2. Copy a descriptor from examples/ and change its slug, title, kind, revision and destination.
3. Use `external-web` for a link to your own HTTPS experience. It requires no MXT8 furniture or media format.
4. Validate with `node bin/mxt8-place.mjs validate /absolute/path/to/place.json`.
5. Start the visitor preview with `npm run pilot`. Register your private local draft with `npm run place -- create my-room/place.json`. Follow the [working registration and publication instructions](pilot/README.md).
6. In an MXT8 installation with the service enabled, use **Rooms → Visit connected places → Connect your place**. The user signs in on MXT8 and controls publication. Keep account credentials out of the agent conversation.

`connected-web` and `registered-host` examples model future integrations. A descriptor cannot install their services or make the current Mac host serve arbitrary applications.

## Intended connected journey

Build locally → Connect MXT8 → sign in/create account and approve limited access → register a private draft → verify ownership and compatibility → choose audience and hosting → publish → receive a normal MXT8 link.

The agent can prepare the code, descriptor and registration. The user completes account verification, accepts terms and decides the audience/permissions. The service binds any publishing confirmation to the exact revision and hosting choice.

A connection into someone else's place requires that destination's access rules. Adding a portal in a room also requires permission to edit that source room; no automatic backlinks are created.

## Reuse community code deliberately

Choose a project from the separate catalogue, inspect its source, licence, pinned revision, dependency scripts, network use and requested permissions. Test it in an isolated development environment before adopting it. Listing or passing a schema check does not certify the project. An agent should explain what it proposes to install or execute before doing so.

The [official GitHub repository](https://github.com/XEO-Protocol/mxt8-rooms-protocol) is the entry point to give your agent. The local CLI runs today. Account delegation from inside a chat is a proposed extension.
