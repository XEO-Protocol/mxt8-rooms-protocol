# Run the link pilot

Use Node.js 22.13 or later. From the repository root, run `npm run pilot` and open `http://127.0.0.1:4179/places`. Choose **Room 32**, review the destination and open the gallery. On Riley’s site choose **Visit online** for Room 32, then **Enter gallery**. Close the gallery tab to return. Visiting costs 0 Portal Power. Riley’s serves its own artwork.

The gallery is an operator-selected public link. The fixture records that distinction in the directory and at the doorway. The site controls its content, redirects, availability and any consent it asks for. A directory entry establishes no partnership or shared visitor identity.

## Try your own place locally

Copy `examples/gallery.json`, replace the launch URL with your own HTTPS address and edit the title and slug. Run the following from a second terminal in the same directory.

```sh
node bin/mxt8-place.mjs validate --direct my-room/place.json
npm run place -- create my-room/place.json
npm run place -- list
```

The CLI returns your private place ID, generation, exact descriptor digest, a DNS TXT challenge and a `file` challenge where supported. Add the TXT at the exact hostname given or upload the file as described below. For file verification replace `verify` in the following commands with `verify-file`. Use the ID and values from each preceding receipt. The optional `--key=UUID` repeats a command with the same idempotency key.

```sh
npm run place -- verify ID GENERATION
npm run place -- publish ID VERIFIED_GENERATION DIGEST link
npm run place -- withdraw ID PUBLISHED_GENERATION
```

Open `/places/ID` on the local server after publishing and before withdrawal. Choose `public` in place of `link` to list the place in that local directory. `edit ID GENERATION FILE` starts a new draft with a fresh verification code. A live revision keeps its existing destination and expiry until you publish again or withdraw it. Copying another place’s descriptor creates your own private draft and requires proof of control of its destination before publication.

The local CLI acts as the OS user and shares `.pilot/places.sqlite` with the visitor preview. Set `MXT8_PILOT_DATA` for a separate store or `PORT` to choose a preview port. Local commands affect only this SQLite store. The HTTP preview listens on loopback and serves visitors. The account management form is available in an MXT8 installation with the private service binding.

## Verify and renew

Each verification code is valid for 24 hours. Choose one method. The pilot CLI contacts the resolver or the hosting provider only when you request that check.

| Method | How to prove control |
| --- | --- |
| DNS | Add the exact TXT record shown in `dns.name` and `dns.value`. Use **Check DNS record** or `npm run place -- verify ID GENERATION`. MXT8 looks up this TXT record through Cloudflare’s DNS resolver. |
| Website file | When `file` is present, select **Download verification file** or save `file.value` in a plain text file named `file.filename`. Publish it at `file.url` and select **Check verification file** or run `npm run place -- verify-file ID GENERATION`. |

File checks support one project label under `github.io`, `pages.dev`, `netlify.app` and `vercel.app`. Use the root or a simple directory ending in `/` or `/index.html`. For example, the file for `https://artist.github.io/exhibit/#door` belongs in `/exhibit/`. The checker strips the query and fragment. It requests the registry-assigned filename once over HTTPS with a five-second timeout. The response must be HTTP 200, `text/plain`, at most 512 bytes and exactly the code with an optional final newline. Redirects and fallback HTML pages fail the check.

File verification shows that the operator could publish a file in that directory. It makes no claim about the rest of the domain or the content of the place. Use DNS for custom domains. If neither method is available, [direct doors](../START-HERE.md#make-a-direct-door) still work.

Successful verification leaves the draft private until you choose an audience and publish. Listings expire 30 days after verification, even if you publish later. You can remove the file or TXT record once the check succeeds. Choose **Start renewal** or run `npm run place -- renew ID GENERATION` for a new code. Replace the previous code, verify and publish the reviewed draft. Renewal preserves the place ID and `/places/ID` address. The version-specific entry path changes after publication. If the listing expires first, it disappears from search and visits stop until you republish.

## Check the published journey

Use a destination you operate and a second, signed-out browser for the visitor. If you need to keep the place unlisted, skip the public search step.

1. Create a draft with a unique title. Verify the destination. The signed-out browser should find no listing until publication.
2. Publish to **Anyone with the link** and copy the place link. Open it in the visitor browser. Check the displayed hostname, enter the world and close its tab to return. Search should still omit the place.
3. If you want public discovery, choose **Public directory** and **Update audience**. Search for the unique title in the visitor browser.
4. Save an edit to another page you control. Check the previous address still opens until you verify and publish the new destination. The same place link should now show the updated listing.
5. Withdraw the listing. Check that its link and directory entry are unavailable and that a separately shared direct door still works. Verify again if necessary and republish to restore the place link.

Keep the browser, host, verification method and results with your test notes. Leave account details, cookies and verification codes out of shared reports.

## MXT8 app integration

The [public directory](https://mxt8.app/places) and [creator dashboard](https://mxt8.app/places/manage) are available on MXT8. An independent source world can also use a [direct door](../START-HERE.md) when the directory is unavailable.

The private Worker entry point and SQLite Durable Object are in `worker.mjs`. The public app owns account sign-in, verification, current terms, account availability, write rate limits and administrator roles. The gateway forwards a validated account identity over a private service binding. The registry checks destination control and revisions, publishes listings and handles withdrawal. Public directory, detail and entry requests check eligibility of creator accounts against MXT8. The destination receives an ordinary HTTPS navigation.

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
| `verify` (DNS) or `verify-file` (website file) | `generation` |
| `renew` (new code for the current draft) | `generation` |
| `publish` | `generation`, `digest`, `audience` set to `link` or `public` |
| `withdraw` | `generation` |
| `suspend` / `restore` | Empty object, MXT8 administrator required |

Read `GET /api/places/mine` for current status. A receipt records the result at the time of a command. The owner view distinguishes `draft`, `published`, `expired` and `suspended`. `verifiedBy` and `verifiedUntil` apply to the draft. `publication` holds the last selected version, URL, audience, authority, digest and expiry until withdrawal. `publishedVersion` is present as a number only while the listing is live. Timestamps are UTC milliseconds since the Unix epoch.

Visitors can report a listing from the preview. Suspension hides it from the directory and disables existing MXT8 entry links. The private service exposes account erasure to MXT8 so the app can remove a creator’s drafts, proofs, publications and receipts when their account is deleted.

For an isolated MXT8 checkout, bind `PLACES_SERVICE` to `mxt8-places-service` and set `PLACES_ENABLED=1`. Run both local Wrangler configurations together. Configure `RILEYS_PILOT=1` when seeding the gallery. The private service has no public routes. Direct visits, return links and refreshes carry no Portal Power charge or storage allocation. MCP/OAuth, embedded rendering, authenticated handoff and AR are proposed adapters.

