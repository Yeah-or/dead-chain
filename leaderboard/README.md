# Dead Chain rankings

The game works without a server. With no VITE_RANKINGS_API set, only local scores are recorded. An offline copy, a practice session or a finale screening never uploads a score. Scores are independent of SEED and saved plants.

## Server

worker.js handles the /v1 endpoint. Bind a D1 database as DB, apply drizzle/0000_records.sql once, then serve the module over HTTPS. Set VITE_RANKINGS_API to the full HTTPS endpoint ending in /v1 at game build time. The permitted browser origin is https://yeah-or.github.io. No server secrets belong in the game build.

GET /v1?board=survival returns up to 25 public rows with numeric id and value. Other boards are proofs, distance, combo and clean. Times are in tenths of a second. The browser formats ids as nicknames. On a failed fetch it falls back to ten local records per category. The panel polls every five seconds while open.

Sharing is opt-in. Clients generate a random credential kept in local storage and a different id per journey. Writes are serialized. A start opens a run, progress updates every ten seconds, proof records the twelfth proof, loss permits a retry, and win closes the journey. Turning sharing off stops new updates. Past records remain on the server. Treat this as a casual competition. Timing and payload checks catch inconsistent reports, but scores are client-reported and game physics are not verified on the server.

## Checks

Use Node 22.13+ and run `node --test test/records.test.mjs` from the game root. These tests run the Worker requests against the actual schema in an isolated SQLite database, with two simulated clients and a controlled clock. They never write to a public board.
