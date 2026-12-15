# Build sequence and release evidence

This repository prepares the contract and connection work. It does not authorise deployment or change existing product behaviour.

| Step | Deliverable | Required evidence |
| --- | --- | --- |
| 0 — original design | Core descriptor, validator/examples, connector design and separate community model | Initial offline conformance tests |
| 1 — reconciled baseline | Select the actual app release source and shared identity/storage owners | Preserve current production changes; reconcile the conflicting spatial/token migration histories without overwriting applied migrations |
| 2 — small link pilot | Place registration, verified external destinations, audience-aware directory, explicit launch/return and reporting | A gallery with no shared furniture, one business venue and one personal experience connect; private listing does not misrepresent public target privacy; origin hijack/redirect/revocation cases pass |
| 3 — delegated agent connection | Scoped API and OAuth/MCP connector | Real signup/signin/verification/consent and reconnect/revocation in selected agent hosts; duplicate/replayed operations safe; no credential disclosure |
| 4 — connected visits and direct host | Web handoff plus separate adapter for the Mac host prototype | Correct audience, version, expiry, offline, cancellation and return; direct transfer 0 Power; two physical machines/networks; signed/notarised public Mac build |
| 5 — optional richer capabilities | One actual Collection/object or portal-render adapter | Same service rights across engines; no mandatory furniture; isolate third-party code and measure device budgets |
| 6 — AR and chargeable services | Supported AR adapters; independently qualified Power services | Physical iPhone/Android behaviour and authorisation; attributable costs and accepted ceilings; no automatic paid relay |
| Parallel community preparation | Separate metadata-only catalogue and contribution process | Licence, named maintainers, branch/CI safeguards, reporting/removal, accurate review labels; never execute listed code in catalogue CI |

The link pilot can progress without merging every spatial editor or finishing the crafting system. Reconcile the release baseline first, then add only the persistence the connection service needs. Do not make unrelated native format-2 geometry work a prerequisite for an external gallery link; it becomes mandatory when an adapter claims authoritative placement.

## Link pilot as of 28 November 2026

The standalone registry runs locally. MXT8 operates a [live directory and creator dashboard](https://mxt8.app/places) with account-bound registration, DNS or supported website file verification, link-only or public publication, renewal, withdrawal and listing reports. Direct HTTPS travel works between independent hosts. The Summer room lets a visitor set its entrance to an external world. Broader interoperability and delegated agent access are subsequent milestones. See [the pilot guide](pilot/README.md).

## Builder priorities · 15 December 2026

| Order | Implementation and evidence | Next check |
| --- | --- | --- |
| Controls | [Editable defaults](spec/CONTROLS.md), studio example, keyboard, emulated touch and gamepad tests | Physical controller on a desktop and TV, real touch devices and a second world adapter |
| W01 | Direct links and optional listing pilot | Observe an independent creator verifying and withdrawing their own test place |
| W02–03 | [Guest decision and return](spec/GUEST-VISITS.md) with two local origins, independent session state and a simulated private channel | Independent servers, durable recovery and real session binding |
| W04–06 | [Pairs, follower lights and per-person passage](spec/TOGETHER.md) in local fixtures | Integrate the host movement and collision adapters, rehearse turns, reversals, interruption and release |
| W07 | Simulated rain shared in one test instance with a second instance isolated | Two people, then three, on separate devices and networks. Verify a shared action and independent recovery |
| Optional companion | [Follow, wait, return home and change worlds](spec/COMPANIONS.md) with a local avatar | Test body placement and revocation between independently operated hosts. Keep all conversation and credentials at home. |
| Optional chat | [Two chat profiles](spec/CHAT.md) and [Roommate proposal](rfcs/0001-roommate.md) with synthetic in-memory tests | Check human conversation in isolated instances first, then Letter delivery, then revocable private answers. Each needs a reviewed host integration. |

The controls and guest fixtures do not change the public directory, enable account delegation or give a connected site any additional authority.

## First acceptance scenario

A gallery built outside MXT8 registers an owned HTTPS location. A visitor selects its portal, sees the origin and opens the gallery. It has no shelves, corkboard or shared personal-room controllers. The visitor can return to MXT8. A business venue and a personal room repeat the same connection through different codebases.

Then opt one destination into a scoped connected visit and one optional capability. Demonstrate that denying the extra permission leaves the base connection usable where supported.

## Public opening

Publishing the protocol docs can be separate from opening live registration. Publish the exact status and supported versions; do not advertise universal compatibility or a functioning connector until acceptance passes. The official builder repository is XEO-Protocol/mxt8-rooms-protocol. Its original code is available under MIT and its written specification under CC BY 4.0.

The deployed directory stores its own registration records. Direct travel uses 0 Portal Power. Each third-party world serves its own experience.

