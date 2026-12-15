# Chat in a space or a personal room

**Optional proposal · `org.mxt8.chat` major 1** · [Roommates and Letters](../rfcs/0001-roommate.md) · [Local example](../examples/chat/model.mjs)

A visitor says “Meet me by the tree.” A bubble appears above their orb. A friend looking the other way opens **Menu → Chat** and reads the same line. Someone who arrives a minute later sees neither. A visitor who chooses **Ask the guide** gets a private reply with no bubble.

A world can offer either of these experiences. Its operator runs or chooses the service, sets who can speak and handles moderation. Chat can be switched off without closing the door.

| | Public space | Personal room |
| --- | --- | --- |
| Shared conversation | **Space chat** · eligible visitors currently in this copy of the space | **Room chat** · eligible people admitted to this copy of the room, including its owner when present |
| Left drawer | Chat and Visitors | Chat and Visitors |
| Right drawer | Place tools and an optional **Ask the guide** | Optional **Ask Roommate** and **Leave a Letter**. Private settings only for the authenticated owner |
| When the host is away | A place persona can explain the space. There is no personal host or Roommate role | An enabled Roommate can answer from approved material. The visitor decides whether to contact the owner |

The two profiles describe the conversation. A shop, exhibition or game can choose the first even if an individual owns the website. The operator assigns the profile. Neither a descriptor's `kind` nor a display name can assign roles.

## A message has one audience and two views

1. **Show the audience before typing.** Use “People in this Atrium” or “Visitors in this room” alongside the composer, with the place name and a way to inspect the roster. Other copies, friends elsewhere and people looking through a door are outside the audience. A visible orb is no proof of chat access.
2. **Keep drafts local.** A typing indicator is optional and off by default. If enabled, send only a short-lived on/off signal to eligible shared recipients. Expire it within three seconds unless refreshed. Clear on send, blur, cancellation, mute, removal or exit. Never relay keystrokes, private typing or unfinished words.
3. **Send once.** Press Send or Enter after text composition completes. A pending line stays local in the drawer. Only a host-approved delivery may appear above a body. Typing a person's or assistant's name never calls an assistant.
4. **Show a short bubble.** Anchor to the speaker's visible, smoothed orb or avatar, including a follower light. Use the same approved text and message ID as the drawer. Default to eight seconds, two bubbles per speaker, and at most two lines each. Clip long text at a word boundary with an ellipsis. Keep the complete approved text in the drawer. Hide bubbles behind walls, across portals, outside the view or where they would cover a gate or focused control. Fade rather than bounce. Offer reduced motion and bubbles off.
5. **Keep the conversation readable.** The default drawer holds the latest 50 eligible deliveries since joining, in order. Closing the drawer keeps them. Preserve the reader's scroll position, show new activity without stealing focus and announce each new message just once to assistive technology. Old lines never pop back up when the drawer reopens or a visitor returns into view. Let visitors mute, block or report from a message.

**Display range and delivery are separate decisions.** In Space chat someone across the hall can read the line even when the bubble is out of sight. A future **Nearby** audience would need its own label and host-side proximity test for every recipient at send time. Hiding distant bubbles cannot make a message private. Do not offer Nearby on a host that broadcasts to the whole instance.

## Host and client contract

A builder implementing this proposal can add the following optional declaration to `capabilities`. It gives no chat permission, service address, model access or shared identity. Hosts choose the transport. Ignore unsupported optional versions and continue ordinary [direct travel](CORE.md#direct-travel-between-operators).

```json
{ "id": "org.mxt8.chat", "major": 1, "required": false }
```

Use a reliable, ordered chat path separate from lossy position updates. Bind it to an admitted visit in one operator, place, instance and shared channel. Recheck access on every operation. The following records describe the shared path only. Field names match the offline fixture.

| Record | Required behaviour |
| --- | --- |
| Open | Host binds the session and selects `space` or `personal`. Supply a fresh visit binding, audience label, local speaker references, permitted actions and the operator's policy and reporting route. Start with an empty timeline. |
| Send · `{key, text}` | Accept only a fresh client key and plain text on the bound channel. Limit to 280 Unicode code points in this draft. Reject blank or malformed input, markup actions and extra fields. The host assigns speaker, role, time and audience. |
| Deliver · `{id, seq, speaker, text, at}` | An opaque message ID, increasing per-recipient sequence, visit-local speaker reference, that recipient's processed text and host time in milliseconds. Attach to the receiving visit. The sender gets the approved result too. A denial has no shared echo. |
| Remove · `{id}` | On moderation remove both views, previews and pending announcements. Ignore duplicates and late copies of a removed message. A recipient may already have seen a copy. |
| End | On departure, instance change, lost admission or sign-out, stop delivery, discard visit data, cancel private requests and clear the composer. Reject late events, even on return to the same place. |

- Authenticate the sender on the host. Enforce admission, audience, age and privacy settings, posting limits, message checks and operator policy **before** delivery. Check each recipient separately, including both directions of blocks. Missing policy or failed filtering stops delivery. Never broadcast raw text for clients to hide. Render text as text. Names and bodies cannot supply HTML, role badges, code, commands or links with automatic actions.
- Deduplicate by visit, channel and key. Identical retries return the original outcome without delivering again. Conflicting content fails. Use a bounded retry window and retire old keys. Resume only a proven uninterrupted visit with current policy, deduplicated sequence numbers and no replay of expired bubbles. Otherwise reopen empty. Never recover a gap by fetching the whole space's backlog.
- Mute suppresses the selected speaker for the muting visitor. Block stops contact both ways, including private routes and future eligible sessions under the operator's identity policy. Remove affected rows and bubbles promptly. Reports identify the selected message, disclose the evidence sent and reach the **world operator**. A [directory listing report](TRUST.md) has a separate purpose. Publish retention, review, deletion and incident procedures before enabling chat. A 50-line display limit says nothing about server retention.
- Distinguish each human, system notice, guide and delegated AI with host-assigned labels. **Ask the guide** opens a separate exchange scoped to one visitor and the place persona. Show who processes it, what they retain and whether a human sees it. Limit answers to the place's approved information. Never send shared conversation to the guide or publish private questions or answers. A guide may be scripted. Label AI when used.

## Focus, travel and failure

Use [editable controls](CONTROLS.md). Offer Menu → Chat, a touch control and an optional `/` shortcut outside text inputs. One drawer at a time on a phone. Pause world movement, jump and gate shortcuts during chat. Respect text composition and screen readers. Back, Escape or B dismisses the keyboard or drawer and restores focus. Keep **Let go** available during [guided travel](TOGETHER.md). Require fresh movement and interaction input on return.

Keep drafts separate per audience. Never redirect a failed private send into shared chat. On a service outage mark failed sends clearly, permit exit and keep the world usable. Opening a portal changes no audience. Crossing starts a fresh conversation at the destination. Never put chat data, assistant grants, typing signals or reports into appearance, movement packets, a portal preview, party state, directory records, analytics, visit offers or return links.

## Try the model

Run `node --test test/chat.test.mjs`. The [fixture](../examples/chat/model.mjs) uses trusted test handles for already-admitted visits, a deterministic clock, a supplied policy and scripted answers. It exercises audience separation, display, moderation and private routing in memory. It has no sockets, accounts, model provider, durable inbox or live reporting. See the [rollout checks](../rfcs/0001-roommate.md#rollout-and-review) before connecting real visitors.
