# Run the link pilot

Use Node.js 22.13 or later. From the repository root, run `npm run pilot` and open `http://127.0.0.1:4179/places`. Choose **Room 32**, review the destination and open the gallery. On Riley’s site choose **Visit online** for Room 32, then **Enter gallery**. Close the gallery tab to return. Visiting costs 0 Portal Power. Riley’s serves its own artwork.

The gallery is an operator-selected public link. The fixture records that distinction in the directory and at the doorway. The site controls its content, redirects, availability and any consent it asks for. A directory entry establishes no partnership or shared visitor identity.

## Try your own place locally

Copy `examples/gallery.json`, replace the launch URL with your own HTTPS address and edit the title and slug. Run the following from a second terminal in the same directory.

```sh
node bin/mxt8-place.mjs validate my-room/place.json
npm run place -- create my-room/place.json
npm run place -- list
```

The CLI returns your private place ID, generation, exact descriptor digest and a fresh DNS TXT challenge. Add that TXT at the exact hostname given. With the ID and values from each preceding receipt, run these commands. The optional `--key=UUID` repeats a command with the same idempotency key.

```sh
npm run place -- verify ID GENERATION
npm run place -- publish ID VERIFIED_GENERATION DIGEST link
npm run place -- withdraw ID PUBLISHED_GENERATION
```

Open `/places/ID` on the local server after publishing. Choose `public` in place of `link` to list the place in that local directory. `edit ID GENERATION FILE` starts a new draft and produces a fresh DNS challenge. The published revision continues to serve visitors until a new publication or withdrawal. Copying another place’s descriptor creates your own private draft and requires proof of control of its destination before publication.

The local CLI acts as the OS user and shares `.pilot/places.sqlite` with the visitor preview. Set `MXT8_PILOT_DATA` for a separate store or `PORT` to choose a preview port. Local commands affect only this SQLite store. The HTTP preview listens on loopback and serves visitors. The account management form is available in an MXT8 installation with the private service binding.

## MXT8 app integration

The [public directory](https://mxt8.app/places) and [creator dashboard](https://mxt8.app/places/manage) are available on MXT8. An independent source world can also use a [direct door](../START-HERE.md) when the directory is unavailable.

The private Worker entry point and SQLite Durable Object are in `worker.mjs`. The public app owns account sign-in, verification, current terms, account availability, write rate limits and administrator roles. The gateway forwards a validated account identity over a private service binding. The registry performs domain proof, revision checks, publication and revocation. Public directory, detail and entry requests check eligibility of creator accounts against MXT8. The destination receives an ordinary HTTPS navigation.

| Visitor route | Use |
| --- | --- |
| `GET /places` or `GET /api/places` | Public directory. Search title, kind and description with `?q=` (up to 100 characters). Preserve the query and pass the returned `next` cursor as `after`. |
| `GET /places/{id}` or `GET /api/places/{id}` | Public or link-shared place. The JSON representation includes the review and pinned entry paths. |
| `GET /places/{id}/enter?v={version}` | Recheck the exact current publication, then redirect. Changed, expired or withdrawn links show an MXT8 recovery page. |
| `GET /places/manage` | Register and manage places using an existing verified MXT8 account. |

**Builder API.** The app exposes `POST /api/places` with `{"descriptorText":"…"}`. Send subsequent commands to `POST /api/places/{id}/{action}`. Each same-origin request uses JSON, the existing signed-in browser session and a fresh `Idempotency-Key`. Reuse that key for retries of the same logical command within 24 hours. `GET /api/places/mine` returns the signed-in owner's drafts. The standalone CLI gives agents an account-free local workflow.

| Action | JSON fields |
| --- | --- |
| `edit` | `generation`, `descriptorText` |
| `verify` | `generation` |
| `publish` | `generation`, `digest`, `audience` set to `link` or `public` |
| `withdraw` | `generation` |
| `suspend` / `restore` | Empty object, MXT8 administrator required |

A DNS challenge is valid for 24 hours. A verified owner's published link expires after 30 days. To renew, save the descriptor again, verify the new challenge and publish the reviewed revision. DNS resolution uses the fixed Cloudflare TXT resolver. Domain control identifies who can register the address. It makes no claim about the site's future content. Visitors can report a listing from the preview. Suspension hides it from the directory and disables existing MXT8 entry links. The private service exposes account erasure to MXT8 so the app can remove a creator’s drafts, publications and receipts when their account is deleted.

For an isolated MXT8 checkout, bind `PLACES_SERVICE` to `mxt8-places-service` and set `PLACES_ENABLED=1`. Run both local Wrangler configurations together. Configure `RILEYS_PILOT=1` when seeding the gallery. The private service has no public routes. Direct visits, return links and refreshes carry no Portal Power charge or storage allocation. MCP/OAuth, embedded rendering, authenticated handoff and AR are proposed adapters.

