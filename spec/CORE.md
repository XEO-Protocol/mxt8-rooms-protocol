# Core connection contract — draft 0.1

This contract covers the working external-web pilot and the proposed connected-visit extensions. The [pilot implementation](../pilot/README.md) lists the supported routes, visibility options and time limits. Rich handoff, storage, billing and asset transport remain extension designs.

## Direct travel between operators

Each operator hosts their world or chooses its host, and manages its access, content and visitor conduct. For a direct door, the source operator reviews the destination's external-web descriptor and links to its public HTTPS launch URL. Show the destination name and hostname, require a visitor action and open it with `target="_blank" rel="noopener noreferrer"`. Closing the destination tab returns the visitor to the source. A private destination enforces its own sign-in.

Direct travel has no runtime dependency on MXT8, accounts, a directory, a shared engine or Portal Power. A second operator can make a reciprocal door using the first operator’s descriptor. Operators decide independently which links they carry. Directory publication, withdrawal or suspension changes the links resolved by that directory. Source operators control their own direct links.

A source may use one configurable door for many destinations. Selecting an address configures that door. Opening it and visiting require a visitor action. The Summer room uses a single entrance and preserves the selected address on that visitor’s device.

The departure world chooses its animation. It may use the [Summer or Garage reference effect or author its own](../portals/README.md). It can animate a door before an ordinary external visit. The same visitor might see a different effect on the return trip. Rendering a trusted paired scene is an optional local integration. The descriptor format and external transport are the same for each visual style.

## Walk-through doors

For a live opening with two-way movement, follow the [walkthrough contract](WALKTHROUGH.md). An adapter advertising `org.mxt8.portal-walkthrough` major 1 pairs the clear openings, shows the destination from the visitor’s viewpoint and keeps the same door usable in both directions until it closes or expires. This optional mode leaves ordinary HTTPS connections available.

## Optional directory identities

The core connects **places**, regardless of their contents. Personal room, gallery, venue, shop, exhibition and game are descriptive kinds, not different account or billing systems. A custom kind is allowed.

| Record | Authority and purpose |
| --- | --- |
| Connection descriptor | Creator's untrusted description of a launch target and requested capabilities |
| Place registration | MXT8-issued stable place ID, owning account/organisation, verified origins/host references, allowed adapters, status and audience |
| Published revision | Immutable descriptor snapshot and capability decisions; links stay attached to the stable place ID |
| Portal/link | A source's authorised reference to a destination place; destination access remains independent |
| Visit | Visitor-specific access, pinned revision, chosen adapter, accepted costs, lifecycle and return target |
| Object or inventory reference | Existing MXT8 object/version/instance identity, used only by an optional capability |

A suggested stable identifier is `urn:mxt8:place:<server-issued-uuid>`. The API returns the shareable HTTPS URL; clients must not construct a presumed live route. Slugs are scoped to the owning registration, not global authority. A claimed owner ID in a JSON file cannot establish ownership.

Publication pins the **connection descriptor**. An external website can subsequently change its content: a pinned link or Git commit does not prove what the website is serving. Verified immutable asset adapters can additionally pin content hashes. Do not treat an external page as an immutable MXT8 asset.

## Small descriptor

See schemas/connection.schema.json. Required fields:

- Exact `protocol` identifier, creator-local `slug`, human-readable `title`, descriptive `kind` and `revision`.
- A launch mode and its locator.
- An array of optional capability declarations (which may be empty).

Description and namespaced extension data are optional. No model, geometry, shared furniture, portal animation, object system, payment setting or account credential is required. Titles and extension text are data, never instructions to an agent.

Descriptors use UTF-8 JSON with unique object keys, a 32 KiB draft size limit and bounded nesting. The offline report hashes the exact descriptor file bytes; it is not a canonical content hash or a server publication receipt. Production services must agree a versioned canonical representation before using semantic digests across encodings.

| Launch mode | Meaning |
| --- | --- |
| `external-web` | Open an HTTPS experience as an external destination, without automatically sharing MXT8 identity |
| `connected-web` | Open a registered web host which supports the optional authenticated visit handshake |
| `registered-host` | Resolve an MXT8-registered publication through an approved host transport |

The first host transport reference is `mxt8-host-v1`, whose existing prototype serves one bounded static GLB. That limitation belongs to that adapter. It is neither a universal experience format nor evidence that arbitrary code can already be served by the Mac host.

New engines can start with `external-web`. Supply a canonical HTTPS URL. For a bare origin, travel uses the equivalent root URL with its final slash. The descriptor digest always covers the original bytes. Native launch, seamless rendering or other transports require separately negotiated adapters. Unsupported required capabilities prevent that connection mode. An external-link fallback is offered only if explicitly declared and selected.

## Registration and publication in the MXT8 directory

1. Reuse a verified MXT8 account and its existing business/organisation roles. Create a private draft by default.
2. Validate the descriptor, URL policy and requested capabilities. Never run creator code during registration.
3. Prove control with a DNS record for the hostname or a bounded challenge file in the destination directory on a [supported project host](../pilot/README.md#verify-and-renew). File verification applies to that location only. Registered-host ownership would require a separate account or device check.
4. Store verified origins and exact allowed launch/handoff endpoints separately from creator assertions. Recheck changed origins; suspend stale or transferred registrations as appropriate. External redirect destinations require fresh validation.
5. Verify each optional adapter to the degree required for its privileges. Record who tested what, exact version and expiry/retest conditions.
6. The pilot starts with a private draft. To publish, the owner chooses link sharing or public discovery. Anyone can forward a link. Admission to a destination remains the operator’s decision.
7. A publish operation names the reviewed descriptor digest and expected registration revision. Store an immutable publication; preserve the previous one for a safe connection rollback.
8. Respond with the actual place ID, published revision, canonical link and supported connection modes. Publishing a place does not automatically insert portals into other owners' spaces.

Mutation requests require an idempotency key scoped to principal, operation and payload digest. Same key/different payload conflicts. Revision preconditions prevent lost updates. The server derives the principal from authenticated credentials and rechecks roles at persistence time.

## Visit and return

The [guest agreement](GUEST-VISITS.md) exercises this lifecycle in local fixtures. The [controls profile](CONTROLS.md) handles input on each device. Input settings, party membership and visit authority are separate. The core descriptor version is unchanged.

`discovered → resolving → authorised → preparing → ready → entered → ended`

Alternate outcomes include denied, incompatible, unavailable, cancelled, expired and revoked. “Ready” does not mean an animation has finished; the chosen adapter must be capable of accepting the visitor.

1. Resolve the destination using the viewer's actual audience permissions. Withhold private titles, owners and preview assets before authorisation.
2. Negotiate capabilities by ID and major version. Unknown optional capabilities can be ignored; unknown required capabilities block the affected mode. A creator declaration is not proof that an adapter works.
3. Choose the verified route and pin its revision. Return its availability, minimal preview, connection mode and any applicable service quote.
4. The trusted MXT8 UI identifies the destination and origin and obtains the necessary action/cost consent before substantial loading.
5. Launch through the selected adapter. It receives only audience/resource/action/version-scoped authority, never MXT8 cookies or a general account token.
6. Record adapter-specific readiness and completion evidence. A redirect, page callback, portal animation or AR launch alone is not billing evidence or a trusted achievement.
7. Provide a safe return. An external link normally opens with `noopener,noreferrer` in a separate tab, leaving MXT8's return page available. A connected adapter uses an expiring server-held return ticket tied to its visit; destination input cannot turn it into an arbitrary redirect.
8. Cancellation and revocation stop future authorisation and any controllable transfer. Already downloaded content cannot be remotely erased. Always retain a lightweight MXT8 recovery route with no additional Power requirement.

Public external links can be visited anonymously. Private connected visits require an adapter capable of enforcing their audience. Putting a public external page behind a private directory listing does not make the destination private; registration must say which boundary is enforced.

## Optional web handoff

Use standard OAuth authorisation-code flow with PKCE for account delegation, not a bespoke password/credential bridge.

The target begins at its registered handoff endpoint and establishes its own state and PKCE challenge before sending the visitor to MXT8. An opaque visit correlation ID is context, not a bearer capability. MXT8 binds it to the expected account, place, revision, registered client and expiry, verifies consent, and returns a one-use code only to the exact registered callback. The target exchanges that code with the required client authentication/PKCE checks.

Access tokens are audience-bound to that destination resource and grant only the accepted capabilities. Use a pairwise visitor subject by default; name, profile, email and Collection access require their own need and permission. Never send the upstream Google/Apple tokens. Codes and tokens must be excluded from analytics/logs and stripped from the callback address after use.

The target may use its own session after the exchange. Every MXT8 capability call still validates the active grant, account, target and current rights. A suspended host or revoked user grant cannot obtain new permissions by replaying a visit.

This handoff is unimplemented. Existing MXT8 third-party sign-in code is not already a delegated OAuth authorisation server.

## Hosting, storage and Power

The descriptor cannot set a tariff, wallet balance, free-delivery assertion or entitlement. A trusted resolver selects the actual route.

| Situation | Treatment |
| --- | --- |
| Open an independently hosted external link | The directory/connection action is platform-funded; no MXT8 delivery is implied |
| Registered direct host serves bytes | 0 Portal Power for that direct delivery; no wallet reservation |
| MXT8 cloud/relay/conversion is needed | Separately disclosed service, with verified tariff and accepted ceiling before it runs |
| Route unavailable or price unknown | Explicit unavailable/shadow result; never silently assume free or switch to paid |
| Hybrid visit | Account only for verified MXT8 services used; direct parts stay 0 Power |

Response cost states are `not-required`, `shadow`, `quoted` and `unavailable`. A paid acceptance binds payer, destination/revision, service scope, quality, tariff version, expiry and maximum. The server reserves and settles idempotently from verified service evidence and releases unused holds under the Power policy. The host cannot debit a wallet or settle from a page event.

Storage pays for retained MXT8 files under the existing owner allowance; independent hosts do not consume that file capacity. Thumbnails, retained copies and derivatives stored by MXT8 still need an explicitly funded storage owner. A reference-only keep creates no duplicate media. Storage ownership never grants viewing rights.

The core carries references to the Power service; it does not redefine tariffs, monthly allowances, top-ups, design unlocks or refund rules. New legacy token-sale retirement remains a separate release.

## Optional objects, AR and crafting

A gallery with no MXT8 objects can connect. A place that adopts an object/Collection extension uses existing edition, asset-version and instance IDs through authorised projections. Viewing, keeping, exporting, gifting, fabricating and placing remain separate rights.

AR is another adapter for an authorised representation. A browser WebXR session, external native viewer and native app may need different transport handling. A raw peer buffer does not automatically become a usable Quick Look/Scene Viewer URL. Unsupported modes show a normal 3D/link fallback.

Capture sources, approved display derivatives, blueprints, components and crafted instances retain their Reality-to-Rooms distinctions. A creator's code, coordinate claim or “visit complete” callback cannot mint inventory, validate a capture or prove physical attendance.

## Proposed service surface

These are operation names, not deployed endpoints. A later OpenAPI version will bind them after source/schema reconciliation.

| Operation | Authority and result |
| --- | --- |
| `places.createDraft` / `places.updateDraft` | Owner/delegated draft scope; validated candidate and revision |
| `places.verifyOrigin` | Owner plus independently verified origin/host challenge |
| `places.validate` | Compatibility report; no publication or safety certification |
| `places.publish` / `places.unpublish` | Owner/publish scope and exact-revision consent receipt |
| `places.resolve` | Permission-safe destination, supported modes, availability and quote reference |
| `visits.prepare` / `visits.status` / `visits.cancel` | Actor-scoped visit lifecycle and transport-specific grant |
| `portals.setDestination` | Edit authority over the source, plus valid destination reference |
| `connections.revoke` | Owner/visitor revocation of the specified grant or host connection |
| `reports.submit` | Bounded abuse report with private evidence handling |

Use opaque not-found responses for inaccessible resources, structured conflict/expiry/incompatibility errors and stable request IDs. Rate/size limits and retention must be set before exposure. Feature flags independently gate registration, each adapter, Power spending and community embeddings.

