# Ball-istic level server

A small, dependency-free Node.js (18+) server that lets players publish custom levels for everyone.
The game works without it (levels are saved on the device and can be shared with codes), but **online publishing only works once this server is running and reachable.**

## Run it
```
cd server
PORT=8787 ADMIN_KEY=choose-a-secret node server.js
```
Levels are stored in `server/data/levels.json` (set `DATA_DIR` to change it). Back that file up.
Put the server behind **HTTPS** (a reverse proxy such as Caddy or nginx, or any Node host). A page served over https cannot call a plain http server.
Then, in the game, open **Sandbox** and paste the server address into **Level server**, then Save server. The status line turns green when it is connected.

Environment: `PORT`, `DATA_DIR`, `ORIGIN` (CORS allow-origin, default `*`; set it to your game's origin), `ADMIN_KEY` (enables the admin endpoints).

## What it does
- Re-validates every level on the server with the same `lvfmt.js` the game uses: unknown object types are dropped, numbers are clamped, text has `<>` and control characters stripped, object counts are capped per type (max 150 total), the cup must be 6 to 75 m away, a name is required.
- Body size limit 48 KB. Thumbnails must be small `data:image/jpeg|png;base64` strings.
- Rate limits per IP (publish 12 per hour, updates 60 per hour, likes, reports, plays) and 40 published levels per user.
- Edit/delete needs the secret `key` returned when the level was published (stored only as a SHA-256 hash).
- Likes are one per player id. Five different reports hide a level automatically.

## API
| Method and path | Purpose |
| --- | --- |
| `GET /health` | status |
| `GET /levels?sec=&q=&diff=&sort=&page=&by=` | browse and search (12 per page). `sec` is featured, popular, liked, recent, trending, easy, normal, hard, veryhard, extreme, impossible or search |
| `GET /levels/:id` | one level with its full data |
| `POST /levels` | publish `{uid, creator, level, th}` and get `{id, key}` |
| `PUT /levels/:id` | update `{key, creator, level, th}` |
| `DELETE /levels/:id?key=` | unpublish |
| `POST /levels/:id/play`, `/complete`, `/like`, `/report` | counters (`{uid}`; like also `{on}`) |
| `POST /admin/feature` | `{admin, id, on}` marks a level as Featured |

## Known limits (be honest about these)
- The server cannot re-run the physics, so "creator cleared their own level" is checked by the game, not proven to the server. A modified client could publish an unbeatable level. Reports and the admin delete (`DELETE /levels/:id?admin=KEY`) are the safety net.
- Player ids are random strings kept in the browser, not accounts. Anyone can make a new one, so per-IP limits do the real protecting.
- Storage is one JSON file. That is fine for thousands of levels; for a big community move it to a database.
