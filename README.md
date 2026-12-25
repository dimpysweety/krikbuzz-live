# Krikbuzz Live

Real-time cricket match centre: live scoreboard over WebSockets, ball-by-ball feed with replay on reconnect, over predictions and leaderboard, fan chat with AI moderation, AI commentary, AI innings summary and a grounded "Ask the match".

Stack: Node 22.13+, Express, ws, SQLite (`node:sqlite`), Groq LLM, React + Tailwind client (Vite).

## Run locally
    npm install
    npm run build        # builds the React client into client/dist
    # PowerShell:
    $env:ADMIN_EMAIL="admin@example.com"; $env:ADMIN_PASSWORD="choose-one"; $env:SECRET="long-random-text"; $env:GROQ_API_KEY="..."; npm start
    # Mac/Linux:
    ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD=choose-one SECRET=long-random-text GROQ_API_KEY=... npm start
Open http://localhost:3000. Without `GROQ_API_KEY` the app still works: template commentary, keyword Q&A and a word-list moderator. Without `ADMIN_*` there is no admin user.

## Tests
    npm test                                   # unit tests
    BASE=http://localhost:3000 ADMIN_EMAIL=... ADMIN_PASSWORD=... npm test   # + live contract test
    BASE=https://your-app node scripts/load.mjs   # 50 WebSocket clients, reports the delivery spread per ball

## Deploy (Render)
New Web Service from the GitHub repo. Build `npm install && npm run build`, start `npm start`, Node 22+. Add a persistent disk mounted at `/data` and set `DB_PATH=/data/krikbuzz.db`. Set `SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `GROQ_API_KEY`. Run a single instance.

## API
`GET /api/health`, `POST /api/auth/signup|login`, `GET /api/matches`, `GET /api/matches/:id/balls?since=`, `WS /ws?matchId=&since=`, `POST /api/matches/:id/predictions|chat|ask`, `GET /api/matches/:id/leaderboard|summary`, `POST /api/matches/:id/simulate` (admin).

## Design answers
**How a reconnecting fan gets missed balls.** Every ball is stored with an increasing `seq`. The client reconnects with its last `seq`. The server reads the missed balls from the database and sends each as a `ball` message in order, then adds the socket to live fan-out. This all happens in one synchronous block, so no live ball can slip in between: no gaps, no reordering.

**How the AI is stopped from inventing stats.** The LLM never writes a number into an answer. For "Ask the match" it only picks an intent from a fixed list; code computes the answer from stored balls, and anything else is refused. Commentary is generated from one ball's data only and is discarded if it contains a digit. Innings highlights are computed by code; the LLM may rephrase a line only if the numbers stay identical.

**What breaks first at 100,000 fans.** The single Node process: socket memory and the CPU cost of serialising and writing every ball to every socket. SQLite's synchronous calls also block the event loop during replay storms after a network blip. Next steps: several WebSocket instances behind Redis pub/sub, a cache of recent balls for replay, Postgres, capped replay with a score snapshot, and slow-client dropping (already in place).

## Notes
- Overs are numbered from 1. "3 points for the next bucket" means the neighbouring bucket.
- Predictions can only target the next over that has not started. Innings numbers per game are 1 and 2; the demo loops through new games and the leaderboard accumulates.
- Not built: Redis scaling (G1), push notifications, PWA, voice.
