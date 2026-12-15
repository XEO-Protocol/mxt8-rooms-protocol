# Guided travel between friends

[Try the optional Avatar SDK integration](AVATAR-SDK.md) with the two local preview checkouts.

**Local prototype · W04–W06.** One visitor offers a hand to another nearby visitor. Accepting lets the named lead steer the group. Everyone keeps their own view, identity, decisions and immediate exit. Each destination requires a separate decision. A direct HTTPS door works for an individual as usual.

For an owner and a designed character see [travelling Roommates](COMPANIONS.md). Reuse the formation and path. Keep every person’s invitation, identity and release controls separate.

## One local room

- Start with **Take my hand**, identify the lead and give the recipient a choice to accept, decline or ignore. Expire old offers. Provide **Let go** throughout on keyboard, touch and controller. Back should stop guidance before doing anything else. On disconnect, stop following. This example releases the party if its lead leaves. To change leaders, release and ask again.
- At two, keep the two chosen looks. Stand side by side and match the inside hands. A guest light can float near a hand. Two lights also work. At a narrow threshold, release the visual grip, stay linked in single file and rejoin on clear floor.
- At three or more, keep only the lead in their chosen look. Render each follower once as a host light in join order. Preserve an approved tint when possible. Pearl and Orbit are examples of local treatments. Store the original looks separately for restoration. This test lane is limited to five participants.
- Follow the recent walking path. Cap travel speed, validate the full movement of each person and stop at obstacles. When somebody releases, close the gap at walking speed. At two, restore the pair. At one, restore solo control. Never place an invisible full figure behind a light.

[The local authority](../examples/visits/together.mjs) creates a handle for each authenticated fixture participant. Keep each handle on its own host session. The observer reads the visible bodies. The party invitation is only visible to its intended visitor. The short-lived IDs here are local occupant labels. Never accept an actor from a client-supplied ID.

```js
import { createLane } from './examples/visits/together.mjs';

const room = createLane();              // Empty test floor.
const alex = room.connect();
const sam = room.connect({ light: 'orbit' });
alex.invite(sam.id);
const offer = sam.view().offer;
sam.answer(offer.id, true);             // Sam's explicit acceptance.
alex.steer(0, 1);
room.step(1 / 60);                      // Host clock.
const bodies = sam.view().bodies;
sam.letGo();
```

For the [body adapter](../examples/visits/bodies.mjs), supply trusted local `avatar(look)`, `light(tint, style)` and `attach(root)` functions. The factories return `{root, update, dispose}`. The renderer disposes replaced bodies before installing new ones. `update(seconds, {motion, hand})` can pose the requested inside hand. Adjust grip reach and shoulder height for the host's own rig. Preserve a static presentation. [Avatar protocol examples](https://github.com/XEO-Protocol/mxt8-avatar-protocol/tree/293d94021785eaff7199d4b6b6955a4cc7d90e5e) are available separately.

The lane uses metres on a flat floor, fixed +Z facing, a short trail and a supplied `clear(previous, next, id)` segment test. The default accepts every segment on an empty floor. Supply real collision, sightlines, room membership, per-visitor visibility, capacity, navigation and timeouts in a world. A room's ordinary occupancy policy remains separate from ending guidance.

## One doorway

[passage.mjs](../examples/visits/passage.mjs) takes a trusted [paired opening](WALKTHROUGH.md), its token, the original deadline, a destination and host callbacks. Create one offer per person per direction. Only that person's session can answer it. The host tests the physical threshold, current membership, route, door token, revision, safe landing, admission and shared deadline. Its synchronous commit must check all preconditions once more when recording the new side. A spent attempt must be reconciled before retrying. A reversal receives a fresh decision on the same countdown.

If the gate closes halfway through, preserve each person's last confirmed side. Release the separated travellers and provide an ordinary exit on both sides. A companion cannot spend another's permission, open another person's browser, buy for the group or carry anyone's account into a world.

Run `node --test test/together.test.mjs test/passage.test.mjs`. These examples cover local authority and adapters. In the [local visitor test](../test/visits.test.mjs), one participant starts rain in the shared exhibition. Two companions observe the change. Another instance stays dry, and a refused visitor stays at home. Independent hosts still need consent, admission, shared action, reconnect and recovery checks on separate devices and networks. No cross-world party service is enabled.
