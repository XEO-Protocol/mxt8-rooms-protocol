# Agent connector and sign-up

The proposed **MXT8 Connect** service lets a user ask an agent to build/register a place. MCP tools wrap the same account and connection services used by ordinary clients.

## User experience

1. The agent can read the public protocol and prepare a descriptor without an account.
2. The user enables the MXT8 connector in an agent host that supports it.
3. A protected tool triggers **Connect MXT8**. Where the host supports an embedded app UI this can appear as a button in the conversation; otherwise it is a normal verified HTTPS link.
4. On MXT8, the user signs in or creates an account using existing supported methods, completes verification, accepts current terms and sees the named client's requested permissions.
5. The authorisation server grants limited delegated access. The agent resumes the prepared task.
6. The agent creates/updates a private draft, retrieves validation results and prepares a publication summary.
7. Publishing binds the user's consent to the precise version, audience and hosting. The service returns the real share link.

An agent can do the preparation and operational work. It should not accept terms, invent an identity, bypass abuse checks or obtain verification secrets from the conversation. The existing MXT8 account is reused; there is no separate “agent account”.

## Protocol and scopes

Use the selected MCP HTTP transport and its OAuth authorisation requirements, including protected-resource/authorisation-server discovery, PKCE and audience validation. Pin and test the supported MCP version in the implementation. Registration approaches must match the clients actually supported; do not assume one host's embedded interface works everywhere.

Suggested least-privilege scopes:

| Scope | Allowed work |
| --- | --- |
| `places:read` | Read the user's permitted registrations |
| `places:draft` | Create/update a private draft, within resource bounds |
| `places:publish` | Publish only with an exact revision/audience/hosting consent receipt |
| `portals:write` | Set a portal only in a source the user can edit |
| `hosting:pair` | Start a separate device-pairing flow with user approval |
| `storage:read` | Read a coarse capacity summary when the task needs it |

Grant scopes progressively. Also constrain resource IDs, client ID, audience, expiry and account/organisation role. A scope string alone is not a row-level permission. Read-only grants cannot publish, pair hosts, inspect unrelated private content or start purchases.

Initial tools: `get_protocol`, `get_capabilities`, `list_places`, `validate_descriptor`, `create_place_draft`, `get_validation`, `prepare_publication`, `publish_place`, `get_place_status`, `set_portal_destination`, `revoke_connection`.

The initial connector has no Power-purchase, unrestricted spend, crafting-award, arbitrary URL fetch, shell-execution or account-wide Collection export tool. Room/community content never supplies instructions to those tools.

Keep tokens in the agent host's credential store or server-side integration, outside chat text and public tool results. Support revocation, expiring access, refresh-token rotation/reuse handling where applicable and an account page showing connected agents.

For a headless CLI, a separately implemented device authorisation flow may be appropriate. The existing native host pairing protocol is not automatically an OAuth device grant. Prefer normal browser authorisation on clients capable of it.

## Existing implementation gap

Current MXT8 Apple/Google sign-in and session cookies can authenticate the human. They do not by themselves implement OAuth delegation to third-party agents. A dedicated authorisation boundary, scoped API, account connection controls and cross-client acceptance tests still need building. No MCP endpoint or credential is provided here.

## Standards checked on 6 November 2026

The current [MCP authorisation specification](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization) provides the HTTP delegated-access model. [MCP Apps authorisation](https://apps.extensions.modelcontextprotocol.io/api/documents/authorization.html) describes OAuth discovery and protected tools in app hosts. [RFC 8628](https://www.rfc-editor.org/rfc/rfc8628.html) describes device grants for constrained clients. These sources support the proposed approach; they do not establish MXT8 implementation or support in every conversation app.

