# Dead Chain rankings

The GitHub Pages build uses the public URL in .env.production. Without VITE_RANKINGS_API the game records local scores only. Add ?offline to the game URL to skip networking for that visit. An offline copy, a practice session or a finale screening never uploads a score. Scores are independent of SEED and saved plants.

## Production

The dead-chain-rankings Worker uses the D1 binding DB on Workers Free. Its initial schema was applied once from the D1 console. For the current database, keep this binding and do not replay 0000_records.sql. The Worker and the GitHub Pages client deploy independently. Check the [survival board](https://deadchain.fun/v1?board=survival) and the [in-game rankings](https://yeah-or.github.io/dead-chain/?ranks=1) after a change. An empty rows array is normal before anyone has shared a run.

## Server

worker.js handles the /v1 endpoint. Bind a D1 database as DB, apply drizzle/0000_records.sql once, then serve the module over HTTPS. Set VITE_RANKINGS_API to the full HTTPS endpoint ending in /v1 at game build time. The permitted browser origin is https://yeah-or.github.io. No server secrets belong in the game build.

From the leaderboard directory, Wrangler can use wrangler.jsonc to provision the Worker and its D1 binding on the intended Free account. For a fresh deployment run `wrangler deploy`, then `wrangler d1 migrations apply DB --remote` before connecting the game. If the database already exists, bind its ID in the config and use the migration history of that database. Verify that `/v1?board=survival` returns HTTP 200 and valid JSON. The public URL belongs in VITE_RANKINGS_API, never a Cloudflare token.

GET /v1?board=survival returns up to 25 public rows with numeric id and value. Other boards are proofs, distance, combo and clean. Times are in tenths of a second. The browser formats ids as nicknames. Add the numeric public id as &id=123 to include the runner's best score and rank even outside the top 25. The results screen shows the first three names and the current attempt separately. On a failed fetch it falls back to ten local records per category. The panel polls every five seconds while open.

Sharing is opt-in. Clients generate a random credential kept in local storage and a different id per journey. Writes are serialized. A start opens a run, progress updates every ten seconds, proof records the twelfth proof, loss permits a retry, and win closes the journey. Turning sharing off stops new updates. Past records remain on the server. Treat this as a casual competition. Timing and payload checks catch inconsistent reports, but scores are client-reported and game physics are not verified on the server.

## Checks

Use Node 22.13+ and run `node --test test/records.test.mjs` from the game root. These tests run the Worker requests against the actual schema in an isolated SQLite database, with two simulated clients and a controlled clock. They never write to a public board.
