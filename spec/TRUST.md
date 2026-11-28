# Trust boundaries and separate community catalogue

No maintainer can guarantee that arbitrary contributed code or a changing third-party website is safe. The design limits what it can do to MXT8 and gives users accurate evidence.

## Three separate surfaces

MXT8 runs its own worlds and moderates its directory entries. A world operator is responsible for the world they host, including access, visitor conduct, content and incident response. A visitor can report an MXT8 listing from its detail page. MXT8 can remove the entry and stop resolving its directory links. Other operators can independently change the doors on their own sites. These technical controls describe who can act on each surface. Legal obligations depend on the service and applicable law.

| Surface | What belongs there | Trust meaning |
| --- | --- | --- |
| Official protocol repository | Core contract, maintained SDK/reference code, conformance tests and reviewed releases | Officially maintained within stated scope; not a promise of defect-free software |
| Separate community catalogue | Metadata and links to author-owned project repositories | Discoverable contribution; no automatic execution, installation, endorsement or support |
| Independently hosted experiences | Creator's website, engine, plugins, scripts and assets | Runs on its own origin under its operator's control; limited MXT8 grants only when approved |

Do not put unreviewed community runtime bundles in an official SDK release or serve them from MXT8's authenticated origin. A contributor can submit improvements to the official repo through normal review; contributor identity does not grant merge/release authority.

## Evidence labels

Track separate fields, not a single green “safe” badge:

- Listing: submitted, listed, suspended or removed.
- Checks: metadata, licence, dependency/security scan and protocol conformance, each with date, exact revision, method and result.
- Human review: reviewer, precise scope, limitations and date; absent by default.
- Support: community-maintained or explicitly official-maintained.
- Release identity: repository, exact commit/tag and integrity/provenance evidence where available.

Scanners miss malicious behaviour and false positives occur. A code review is bounded to the revision/scope reviewed. A hash pins bytes but does not prove they are benign. A linked live website may change independently of its listed source revision.

## Execution boundaries

The safest first connection is an explicit external launch with the destination's name and origin, leaving a trusted MXT8 return page. Users must be able to report it. No cookies, private items or background account grants are forwarded.

Embedding is a later, separately tested adapter. Use a separate origin, restrictive iframe sandbox and Permissions Policy, a bounded message schema, exact source/origin checks, nonces and capability-scoped messages. Never permit arbitrary top navigation, camera/microphone, clipboard, downloads or wallet actions by default. Some legitimate applications will not work inside those restrictions; external launch remains available.

A frame sandbox limits browser privileges; it is not proof that an application is harmless. Community code must also be reviewed before a developer installs it locally, where dependency scripts and build tools can have filesystem/network access. Test untrusted builds in a disposable constrained environment without production secrets or host mounts. A normal development container with host credentials is not sufficient isolation.

## Privileged operations

Keep permissions and money server-side. Validate the caller, account status, destination, resource, action, version, expiry and current rights on every protected operation. Do not trust client-reported balances, ownership, costs, visit completion or reward quantities.

Separate public preview from private content, and access from export/keep/gift/fabrication. Limit a connection to selected resources. Direct self-hosting stays 0 Power for direct bytes; a creator cannot label a cloud route “free” or cause silent paid fallback.

For server-side origin verification and previews, use controlled egress, strict HTTPS/port policy, response/content/time/size caps, public-address checks at connection time, redirect checks and DNS-rebinding protection. Offline URL syntax checks in this repo do not perform those duties.

## Repository operations

Before opening contributions: protect the default branch and release tags; require review for core, auth, permissions and workflow changes; restrict release credentials to reviewed environments; make dependency/script changes visible.

Untrusted pull requests must not receive secrets or a write token. Never combine `pull_request_target` privileges with checkout/execution of contributor code. Community catalogue CI should validate metadata as data. Avoid downloading, importing, installing or running projects named by entries.

Provide a reporting route, suspend harmful listings/registrations, revoke future grants and publish narrowly scoped advisories. Revocation cannot uninstall a package or erase content already downloaded. Maintain a removal/appeal process without implying that continued listing is a certification.

## Adoption rule

The platform can connect an independent place without endorsing its code. Moving a community component into the official SDK is a separate adoption decision requiring licence/maintenance assessment, review, tests and a pinned release. There is no automatic promotion path.

## Supporting references

The browser restrictions and their limits are documented in the [MDN iframe reference](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe). Repository workflows should follow [GitHub's secure-use guidance](https://docs.github.com/en/actions/reference/security/secure-use), especially around untrusted pull-request code and privileged triggers. Both were checked on 6 November 2026; neither is a certification of a community project.

