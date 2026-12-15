# Connect your own virtual place

**[Avatar SDK preview](spec/AVATAR-SDK.md)** · Connect a Pearl or Orbit, render handholds and show a companion with permission. Includes a local integration check.

Give your agent the [official repository](https://github.com/XEO-Protocol/mxt8-rooms-protocol) and the following prompt.

> Read README.md, AGENTS.md, spec/CORE.md and portals/README.md. Help me connect my virtual place. Preserve my engine and interactions. For walkable worlds read spec/CONTROLS.md and offer the familiar editable controls where they fit. Keep existing gameplay and tell me about any differences. Give my world one retargetable exit and let me choose White glow, Deep space, Summer liquid glass, Garage green or my own departure effect. Prepare an external-web descriptor and check it with validate --direct. Keep a direct HTTPS link available. If I want an MXT8 listing, take me to the creator dashboard to sign in, verify my destination and choose who can discover it. Test travel through the actual door and report whether my listing is published. I’ll enter account credentials on MXT8.

For walk-through travel, read [the two-way doorway contract](spec/WALKTHROUGH.md). Match both clear openings and test W into the other studio and S back before the same countdown expires. Keep a normal HTTPS option for independent sites.

**Want a ready-made effect?** Try [White glow](portals/BUBBLE.md#white-glow) for a moving opening shaped like the smaller door or [Deep space](portals/BUBBLE.md#deep-space) for a dark star field. A world [without a door](portals/BUBBLE.md#worlds-without-doors) can mark a free-standing threshold. The connection protocol leaves the appearance to each builder.

For different door sizes, give your agent the [Bubble guide](portals/BUBBLE.md) and [measurement profile](spec/APERTURES.md). Exchange one JSON measurement per end. Run `node bin/mxt8-aperture.mjs examples/apertures/arch.json examples/apertures/studio.json` with the examples first and then your own files. A match confirms the dimensions only. The operators separately agree how to admit visitors, show the live view and handle return travel.

For the working portal code, start with [Build an animated departure portal](portals/README.md). Run `npm ci --ignore-scripts` and `npm run portals` to try both directions. The guide covers adapting an existing door, designing your own effect and visiting an independently hosted world.

## Add familiar controls

Start with the [mapping and integration example](spec/CONTROLS.md), then open the [studio adapter](examples/animated-portals/controls.mjs). Try Jump, Choose destination, Walk through, Back, a remap and disconnect. Keep the same prompt for the action that actually runs. Use the [guest tests](spec/GUEST-VISITS.md) and [guided travel examples](spec/TOGETHER.md) only in an isolated test environment. An ordinary direct door sends no visitor profile.

## Offer chat where it fits

Read [Chat in a space or personal room](spec/CHAT.md) and the [Roommate proposal](rfcs/0001-roommate.md). Tell your agent which visitors can talk, who handles reports and how long messages are kept. Rehearse with synthetic visitors first. Skip both proposals for a world without chat.

## Make a direct door

1. Install dependencies with `npm ci --ignore-scripts`.
2. Copy a [shop](examples/virtual-shop.json), [game](examples/game-world.json), [personal space](examples/personal-room.json), [venue](examples/business-venue.json) or [gallery](examples/gallery.json) into `my-room/place.json`. Change its slug, title, kind, description, revision and destination. The example domains are placeholders.
3. Use `external-web` for a link to your own HTTPS experience. It requires no MXT8 furniture or media format.
4. Run `node bin/mxt8-place.mjs validate --direct my-room/place.json`. Expect `ok` and `directPortal` to be true. Try the address in a browser too. A bare origin such as `https://shop.example.org` opens its root page.
5. For a direct door, run `node bin/mxt8-place.mjs direct-portal my-room/place.json` and give the resulting HTML link to the operator of the source world. They choose whether and where to put it. To connect both ways, repeat with the other world's descriptor. The generated link works without JavaScript, a directory or an MXT8 account. A 3D door can offer the same link after the visitor selects it.

The [proposed examples](examples/proposed/) model `connected-web` and `registered-host`. Those modes are outside the current direct door and directory workflow.

## Optional MXT8 discovery

1. Open [Connect your place](https://mxt8.app/places/manage). Sign in or create and verify an account. Paste your descriptor or choose a template and replace its details. Select **Create private draft**.
2. Verify your destination within 24 hours. Add the displayed TXT record and select **Check DNS record**. If **Download verification file** appears, you can instead upload that file next to your page and select **Check verification file**. See [eligible hosts and paths](pilot/README.md#verify-and-renew).
3. Check the destination and audience. **Anyone with the link** keeps the listing out of search. Anyone can forward that link. **Public directory** adds the listing to search. Your own site handles sign-in and private content in both cases.
4. Select **Publish this revision**. Share the address from **View published place**. Test the listing as a visitor and check the return journey. The listing expires 30 days after verification.
5. To keep the same address, choose **Start renewal**, use the new verification code and publish again. Check for unpublished edits before you do. **Withdraw published place** removes the directory link. Direct doors between independently hosted worlds continue to work.

To rehearse locally, start `npm run pilot` and use `npm run place -- create my-room/place.json`. Follow the [local publication instructions](pilot/README.md).

## Intended connected journey

Build locally → Connect MXT8 → sign in/create account and approve limited access → register a private draft → verify ownership and compatibility → choose audience and hosting → publish → receive a normal MXT8 link.

The agent can prepare the code, descriptor and registration. The user completes account verification, accepts terms and decides the audience/permissions. The service binds any publishing confirmation to the exact revision and hosting choice.

A connection into someone else's place requires that destination's access rules. Adding a portal in a room also requires permission to edit that source room; no automatic backlinks are created.

## Reuse community code deliberately

Choose a project from the separate catalogue, inspect its source, licence, pinned revision, dependency scripts, network use and requested permissions. Test it in an isolated development environment before adopting it. Listing or passing a schema check does not certify the project. An agent should explain what it proposes to install or execute before doing so.

Give your agent the [official GitHub repository](https://github.com/XEO-Protocol/mxt8-rooms-protocol). It can prepare and validate the descriptor and generate the door today. You complete sign-in and publishing on MXT8. Account delegation from inside a chat is a proposed extension.
