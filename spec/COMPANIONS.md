# Take your Roommate with you

[Try the optional Avatar SDK integration](AVATAR-SDK.md) with the two local preview checkouts.

**Optional proposal · `org.mxt8.companion` major 1 · offline example**

You design a character at home. Choose **Come with me**. It bobs along at your side, tucks behind you at a narrow door, then comes back alongside once you are both clear. In a gallery the resident guide still answers for the gallery. Your companion can come even if both of you have chat switched off.

A [Roommate](../rfcs/0001-roommate.md) can answer for a room with the owner's permission. A travelling companion is a visual follower. Either feature can work alone. No voice, inference, speech bubbles, history access, moderation powers or owner delegation follows the avatar. A visitor may take their own character, never another person's resident by asking it to follow.

## Owner and host choices

1. **Create at home.** Let the owner name the character, preview a validated light or figure, and connect an optional home assistant independently. Offer **Come with me** to the authenticated owner only. Explain which worlds, what the destination would see, who can see the body and how long the choice lasts. Default off. The local example is visible only to the owner.
2. **Walk together.** Reuse the [handhold](TOGETHER.md) animation and tested path. The human always leads. Use an available hand for compatible rigs or hover a light beside the person. Use single file at a narrow opening. Give a real friend priority. In a group, place one compact light after the human line and keep the original design for later. Check clearance. Hide a blocked follower without moving the visitor or triggering an interaction.
3. **Pass the door.** Keep the source body until the human's crossing is confirmed. Failed crossing leaves it on the original side. A successful crossing retires that body. Ask the receiving operator for its own current admission decision within the agreed trip. Start a fresh local body only when allowed. A closed door, denied companion, link-only destination or unavailable host must never strand a person. Treat a refusal as **Send home**. A return is another visit. Ignore repeated or late arrivals.
4. **Stop.** Offer **Wait here**, **Come with me** and **Send home** on every supported visit. Waiting parks the character for this visit. Leaving while it waits ends the trip. Revoke on disconnect, operator refusal, expiry, changed owner or withdrawal. Never leave an unattended listener behind. An owner may separately allow a home FAQ while away. When the owner comes home, show just one instance of their character.

A destination may decline, substitute its own light or keep the companion private. Explicitly label any shared rendering as a companion and let others hide or report it. Do not add it as a human visitor, use a human handhold consent slot, pay gate fees for it, or let it invite people, steer, vote, buy, collect or open doors. Keep its rendering within the destination's own resource budget.

## Offline example

```js
import { createCompanion } from './examples/visits/companion.mjs';

const home = {}, gallery = {}; // Fresh handles supplied by the test host.
const allowed = new Set([home, gallery]);
const friend = createCompanion({ name: 'Moss', style: 'orbit' },
  { mayAppear: visit => allowed.has(visit) });
friend.follow(home);                    // Owner chose Come with me.
friend.body(home, { narrow: true });    // The local renderer switches to single file.
friend.arrived(home, gallery);          // Only after the visitor arrives.
friend.body(gallery);                   // Owner sees one local character.
friend.waitHere(gallery);
friend.sendHome();
```

Run `node --test test/companion.test.mjs`. The [fixture](../examples/visits/companion.mjs) takes an optional `look` under the [avatar limits](../examples/visits/avatar.mjs). The host owns the controller and its policy. Permission must be explicit at each visit and is rechecked on every body request. This example expires after 15 minutes without renewal during a crossing. These are local choices.

## Before a cross-operator trial

The optional declaration `{"id":"org.mxt8.companion","major":1,"required":false}` advertises interest only. Keep ordinary doors working. No live exchange or remote assistant endpoint is defined. Never put the controller, credentials, full profile, assistant memory, room chat, Letters or a stable tracking ID in a portal, preview, link or name. The example's visit objects never go over a network.

First prove owner consent and destination admission with two isolated hosts. Test a revoked grant during arrival, denial without blocking the person, retry after a lost acknowledgement, expiry, restricted names and avatars, a crowded doorway, a friend joining and leaving, and a safe return with one body. Require separate review and consent before any destination can see a name or appearance. Sharing chat or personal context would need its own proposal.
