# RFC 0001 · The personal Roommate and private Letters

**Proposed for review** · MXT8 Rooms Protocol · optional `org.mxt8.roommate` major 1 · no new core fields or live permissions

## The visitor experience

In a personal studio, a visitor asks “Do you make A3 prints?” The artist is away. **Room chat** would ask the other visitors. **Ask Roommate** asks the artist's clearly labelled assistant privately. It can explain the sizes the artist has approved. If it cannot confirm availability, the visitor can choose **Leave a Letter**, edit a question, review the recipient and send only that text. A Letter also works when the Roommate is off.

In a public gallery the right drawer can instead offer **Ask the guide**. The guide represents the venue. It has no artist mailbox, owner tools or permission to answer for an individual. See [shared chat](../spec/CHAT.md) for bubbles, history and delivery.

## What a builder offers

```json
{ "id": "org.mxt8.roommate", "major": 1, "required": false }
```

Propose this only for personal rooms with a delegated assistant. A Letter is an independent operator feature. Shared chat, private assistance and Letters can each be unavailable. Discover the actual actions from the authenticated host on entry and refresh on change. Ignore unsupported versions. A direct HTTPS door still works.

| Action | Who sees it | What authorises it |
| --- | --- | --- |
| Ask Roommate | One visitor and the named service. No automatic transcript to the owner | Current visit, visitor's explicit private request and an active owner grant |
| Leave a Letter | Sender and the verified intended owner through the disclosed delivery service | Separate mailbox permission and the sender's confirmation of the exact preview |
| Side Chat, knowledge, connections and settings | Authenticated owner only | Independent verified owner session and checks on each resource and action |
| Room chat | Eligible people present in this instance | Ordinary shared policy. No assistant subscription, owner archive or background summarisation |

“Private” describes who gets a conversation in the product. Before any private send, disclose the operator, processors, applicable review, retention, deletion, reporting route and any costs. If staff can review messages say so. Do not promise end-to-end encryption on the basis of a drawer label.

## Permission and delivery

1. **Owner setup.** Default off. Verify current room control. The owner selects a named assistant, public-facing knowledge revision, permitted visitor class, expiry and whether it may answer while the owner is away. Show the exact visitor view and how to disable it. Keep credentials and grants on the operator's service. Permit only answering questions from the approved subset. Exclude owner chat, memory, inbox, contacts, files, connected accounts, transactions, moderation and external tools.
2. **Ask.** Give the visitor a separate composer and visible recipient, for example “Mira · AI Roommate for Sam”. Explain what Sam will receive. A sender never selects a trusted role. Bind each request to one visit, conversation, principal, room, owner, grant revision and attempt. Apply the host's admission, block, safety and rate decisions. Treat visitor text and retrieved content as data. Recheck all permissions and the current revision before returning a result, including after an asynchronous call. A revocation, transfer, expired grant or departure cancels outstanding work. Suppress late responses. An unavailable answer may offer a Letter if permitted.
3. **Write.** Start a new blank Letter unless the sender explicitly chooses text to copy. Include no transcript, implicit contact details or hidden attachments. The host resolves the current owner and issues a short-lived, sender-bound preview for the exact recipient, content and disclosure. Editing, switching owners or changing policy requires another preview. Let the visitor cancel.
4. **Confirm.** Recheck the address, admission, block state and mailbox policy. Commit once under the reviewed attempt key. Retries with identical content return the same receipt. An uncertain result stays pending while status is checked. A delivery receipt does not mean the owner read the Letter. Authorise reading and deletion independently, expire data on the disclosed schedule and support reporting. A visitor never gets a mailbox listing.
5. **End.** Destroy private visit state on exit. A deliberately delivered Letter has its own disclosed lifetime. No automatic follow-up, public answer, cross-world thread or grant transfer. Owner presence does not silently add them to an existing private exchange.

## Design a Roommate

Let the owner choose a name, an [avatar](../examples/visits/avatar.mjs), a greeting, topics, and whether to answer when they are away. Offer a preview as a visitor and an immediate off switch. A world can supply an authored character, an approved FAQ or an independently operated assistant. Distinguish a scripted answer, an AI response and a human message in the UI.

Hook up replies on the home service. Verify the room owner there, bind a locally reviewed adapter to that owner's grant and keep the provider, secrets, billing and private data there. Pass only the question and owner-approved knowledge needed for that answer. The [offline example](../examples/chat/model.mjs) uses a trusted function as a stand-in. A visitor, uploaded avatar or place manifest cannot supply a callback, credential, arbitrary URL or executable. When the adapter is down or revoked, turn off replies and leave the other room functions alone.

## Come with me

An owner may also want their Roommate to travel. The [companion proposal](../spec/COMPANIONS.md) separates appearance and following from the private answer grant. A visitor talking to a room's resident cannot take them away. A guest's own companion can accompany them without replacing the venue's guide.

## Rollout and review

- **First, shared human chat.** Try two independent visitors in one instance and a third in another. Verify membership changes, moderated and removed messages, duplicate delivery, mute, block, report, delayed packets after travel, short outages, focus and a clear portal on phone, tablet and controller. Either operator can decline chat while keeping travel.
- **Then Letters.** Use synthetic accounts and a private test inbox. Test an unrelated reader, changed recipient, altered preview, changed block state, retry after a lost receipt, deletion and expiry. Confirm no duplication or disclosure.
- **Then delegated answers.** Test owner absence and return, disallowed topics, impersonation, service outage and revocation during a reply. A scripted guide or an owner-written FAQ may meet a world's needs without an AI provider.

The [offline model](../examples/chat/model.mjs) and [tests](../test/chat.test.mjs) illustrate the choices. They confer no privilege. The operator must supply identity, moderation, consent, isolation, private storage and failure handling. No shared billing, storage allocation or Portal Power charge follows from the declaration.

Before deployment review the operator's safeguards, who can contact whom, retention periods, cost, owner verification, inbox recovery and any processor. For rollback disable the affected action, revoke outstanding grants and previews, preserve access to previously accepted Letters under the stated policy and keep shared chat and travel independent. No migration for existing places. Follow [governance](../GOVERNANCE.md) and the [repository licences](../LICENSE-NOTICE.md).
