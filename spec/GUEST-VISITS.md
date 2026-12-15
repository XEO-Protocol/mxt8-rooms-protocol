# Leave, arrive and return as a guest

**Experimental agreement · local conformance examples.** W02 covers one visitor's decision. W03 runs that decision on two loopback origins. The examples use synthetic guests and a prearranged private test channel. Public worlds can keep using the [direct HTTPS door](CORE.md#direct-travel-between-operators). The [account-backed handoff](CORE.md#optional-web-handoff) is still a proposal.

## The agreement

1. **Offer.** Show the destination name, exact origin, instance, revision, arrival point, optional features and way home. Start with an anonymous visitor. Replacing the target invalidates the offer. Keep the previous location and view at the source.
2. **Choose.** Preview the exact appearance and name separately. Let the visitor share neither, either or both for this trip only. A saved preference or a friend's acceptance gives no consent. Ask again after a change. A malformed or unsupported optional appearance falls back to a local guest light. Explain any incompatible required feature and stop that mode.
3. **Prepare.** Check the operator's admission, availability and safe landing. Bind one short reservation to the approved destination session, origin, instance, revision, arrival and attempt. A public attempt label alone cannot authorise entry. Before commit the visitor remains at the source. No private preview or active copy appears on the other side.
4. **Enter.** Recheck time, access, readiness, revision, session, destination and landing. Spend the reservation once. Record one active location. After an uncertain response read the original attempt's status before retrying. A lost response or tab cannot cause a second entry or reverse the crossing.
5. **Return.** Provide an exit independent of the moving door. End the destination presence once. The source rechecks access and restores its own safe landmark and view or a permitted public entrance. Never follow a return URL supplied by a visitor. Revocation removes active access, with the same recovery path.

Only the separately approved display name and [bounded appearance](https://github.com/XEO-Protocol/mxt8-avatar-protocol/blob/293d94021785eaff7199d4b6b6955a4cc7d90e5e/spec/PROFILE.md) may travel in the example. Hosts validate the appearance independently. In this preview a host can additionally advertise `style`. This allows a visitor sharing a light to separately opt into a presentation hint (`pearl` or `orbit`) for that visit. Leave the hint out by default and when either party declines, when the visitor shares a figure or when the look fails validation. It is a sibling of `look` in the example, never part of the profile or a direct link. A tint does not identify a person. The receiver chooses its own light treatment. No roles, controls, cookies, email, saved games, contacts, purchases, inventory, account grants, code or remote assets are projected. A door has no spending authority.

## Work through a visit

[hosts.mjs](../examples/visits/hosts.mjs) models the two sides. [cases.json](../examples/visits/cases.json) gives requests and expected results. These calls run on the test host. They are not public HTTP endpoints.

```js
import { createHosts, fixtureLook } from './examples/visits/hosts.mjs';

const hosts = createHosts();
const guest = hosts.visitor({ name: 'Sam', look: fixtureLook });
const offer = guest.offer();                          // Review before continuing.
const attempt = guest.prepare(offer, { look: true }); // No name this time.
if (attempt.outcome === 'ready') {
  guest.enter(attempt.id);                            // Destination session.
  const state = guest.status();                       // Reconcile a missing reply.
  if (state.outcome === 'entered') guest.end(attempt.id);
}
```

| Situation | Expected outcome |
| --- | --- |
| `{}` | Guest light in the approved foyer. The previous position is restored on return. |
| `{"name":true}` or `{"look":true}` | Only the chosen field. A later empty choice starts fresh. |
| Both fields selected | A validated figure or light and the chosen display name. |
| Host declines or landing unavailable | `denied`. Stay at the source. |
| Changed revision or cancelled trip | `stale` or `cancelled`. A fresh trip requires a new decision. |
| 30 seconds after reservation in the fixture | `expired`. A portal's visible countdown is independent. |
| Wrong session, route, instance or duplicate redemption | `invalid`. Preserve the legitimate attempt's outcome. |
| Lost acknowledgement | Read the recorded location. Resume from a fresh tab. |
| Permission withdrawn while visiting | `revoked`. Remove presence and offer a safe return. |
| Ordinary external site | Show a separate visitor-activated HTTPS link with no handoff. |

## Run and interpret the evidence

```sh
npm ci --ignore-scripts
node --test test/visits.test.mjs
node --test test/browser/visits.test.mjs
```

The [browser test](../test/browser/visits.test.mjs) starts two local HTTP listeners with different hostnames, origins, host-scoped cookies, admission checks and session records. The test pre-pairs two synthetic sessions. It commits an arrival, deliberately drops the response, closes the tab and recovers from a fresh one. It checks refusing, cancelling, changing the sharing choice, reloading, returning to a safe landing and a mocked HTTPS visit without directory access. No outbound destination is contacted.

The test hosts share a process and use synchronous calls for the commit. The test runner creates and discards all stores. It does not establish trust between independent operators. Before real use, agree a reviewed server-to-server transport, session binding and peer authentication, durable conflict recovery across process crashes and partitions, expiry and deletion, admission revocation, and tests on separate machines. Keep account delegation, payments and public services separate. See [guided travel](TOGETHER.md) for individual decisions within a group.
