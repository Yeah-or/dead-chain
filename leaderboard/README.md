# Dead Chain rankings

The game reads `VITE_RANKINGS_API` from `.env.production`. The public endpoint is [deadchain.fun/v1](https://deadchain.fun/v1?board=survival), which passes every call on to the rankings Worker. Without an endpoint, the game uses local results. Open the game with `?offline` to skip the service for one visit. Practice and the standalone film never submit scores.

## What players share

Online play submits scores automatically under a generated nickname. Open [Rankings](https://deadchain.fun/?ranks=1) and choose **Stop sharing** before **Play** for a private run. The client respects an existing opt-out. **Share scores** resumes uploads from a fresh journey. Switching off sharing keeps published records and still allows viewing public boards.

The browser stores a random runner credential, a public number and local scores. Each journey gets a separate random ID. Clearing site data can lose access to the old runner. SEED and plants remain local. The service checks timing and score bounds, but the game reports its own results. Treat these as casual rankings.

## Scoring and API

| `board` | In game | Best value |
|---|---|---|
| `proofs` | 12 proofs | Lowest elapsed time through the twelfth proof, including checkpoint retries |
| `survival` | Survival | Most active time outside shelters in one life |
| `distance` | Distance | Most metres on foot in one life |
| `clean` | One life | Lowest time to deliver the seed without a death or revive |

Times use tenths of a second. Ties favor the lower public runner ID. `GET /v1?board=survival` returns `board`, up to 25 `rows` and `xEnabled`. Each row has `id` and `value`. When X is enabled it also has `username` and `avatar`, both null for anonymous runners. Add `&id=123` for `mine` with a one-based rank even below the top 25, or null if the runner has no score. The results screen shows the top three and the current attempt separately. Visible boards refresh every five seconds. On a failed fetch the browser falls back to its ten best completed lives per category.

The client serializes `POST /v1` events. A fresh journey sends `start`, then `progress` every ten seconds of play and `proof` on the twelfth proof. A `loss` permits a `retry` and a `win` closes the journey. A paid revive resets survival and distance for the new life and rules out a clean win, even at zero metres.

## Deploy or upgrade

The game and the Worker deploy independently. Apply the database changes first.

1. Keep the existing `dead-chain-rankings` Worker and D1 binding `DB`. The production database already has [0000_records.sql](drizzle/0000_records.sql), applied from the D1 console. Run **only [0001_x.sql](drizzle/0001_x.sql)** there to add profiles and pending authorizations. This migration can run again safely. For a new empty database, run both scripts in numeric order. If using Wrangler migrations, check the migration history before applying anything to a database initialized manually.
2. Deploy [worker.js](worker.js) as a module with the same binding. Anonymous boards work without X secrets. The old `combo` column stays in D1. The Worker ignores that field in older submissions and returns 400 for `?board=combo`. The client retains scores for the four active categories when reading older local saves.
3. Let the game's host pass `/v1` on to the Worker, so players only ever see one address. On Vercel this is the project's own `Rankings` route for `/v1`, `/v1/x/start`, `/v1/x/profile`, `/v1/x/unlink` and `/v1/x/callback`. It drops the `Origin` header on the way. The route is kept in the project's settings, not in this repository.
4. Build the game with `VITE_RANKINGS_API` set to that public HTTPS address ending in `/v1`. The allowed game origin is `https://deadchain.fun`. Keep Cloudflare credentials and X secrets out of the client, repository and public build.
5. Check the survival endpoint for HTTP 200 and a JSON array in `rows`. An empty array is valid. Check the in-game boards and the local fallback separately.

## Optional X profile

1. Configure a confidential OAuth 2.0 web app with read access to the signed-in user's X profile. Register the exact production callback `https://deadchain.fun/v1/x/callback` before deploying the Worker. For another address, change `origin` in [worker.js](worker.js) and register it followed by `/v1/x/callback`.
2. Set Worker secrets `X_CLIENT_ID` and `X_CLIENT_SECRET` and deploy. The flag `xEnabled` reports whether both values are present. It cannot confirm that X API access, credentials or the callback are valid.
3. With score sharing on, select **Connect X** beside **Play** or in **Rankings** and allow the sign-in popup. Check the public handle and avatar. Select the **@handle** and confirm removal to return to a generated nickname. Linking the same X account from a second browser moves the profile to that runner. Published scores stay with their original runner, and each browser keeps its own SEED and plants.

The client posts `{credential}` to `/v1/x/start`, `/v1/x/profile` or `/v1/x/unlink`. Start returns an authorization URL. Profile and unlink return `id`, `username` and `avatar`. When a connection is in progress or fails, the private profile endpoint can also return a short-lived `link` status for the same runner. The public boards never include this status. The callback uses a single-use state and PKCE verifier valid for ten minutes, requests `tweet.read users.read` and reads the signed-in profile from X. The Worker stores the X ID, handle and optional image URL. It discards the access token and requests no posting or refresh permissions. The popup sends only success or failure to the game origin. An isolated popup also works via the private profile endpoint. A failed callback clears its verifier and keeps only a status code in `x_pending.claimed` until the next attempt or expiry. Codes 0 and 1 mean waiting and processing. Codes 2 and above map to `linkStates` in `worker.js`. Failed requests log only the stage, HTTP status and a fixed category. The board displays a snapshot taken at link time. Avatars load from `pbs.twimg.com`.

## X composer and cards

Posting is a separate, player-initiated action. The [draft builder](../src/post-copy.js) opens an editable X composer. No Worker credentials or linked profile are required. The [Vite plugin](../tools/link-cards.mjs) emits six static pages at build time, each with a 1200 × 630 image from [public/cards](../public/cards/).

| Page under `/share/` | Draft |
|---|---|
| `game/` | Invite someone to play |
| `run/` | Challenge with a run result and optional `?survive=` target in tenths |
| `win/` | Delivery, with a time for a clean win |
| `order/` | Catch by a qualifying Injective order, with block and transaction reference |
| `podium/` | Second or third place on a global board |
| `first/` | First place on a global board |

The links open the game. Only the run page forwards a valid survival target. The images are static and X may cache or omit previews. Podium drafts use the best public result at the time of sharing. A shared URL by itself proves no rank. Sample orders and scripted hazards fall back to a regular draft. For another address, change `home` in the draft builder.

## Local checks

Use Node 22.13+ from the game root.

```sh
node --test test/records.test.mjs test/x-worker.test.mjs test/post-copy.test.mjs test/link-cards.test.mjs
```

The tests use in-memory SQLite and mock X responses. They check the production SQL, account linking, scoring, draft text and generated metadata without posting to a live leaderboard or X.
