# Announcements Board API + JWT Auth (Дошка оголошень)

GoIT Homework #4 — **hw3 + JWT authentication**. The pure JSON REST API for an
announcements board from hw3, extended with user registration, login, an access
/ refresh token flow and per-record ownership. Public reads stay open; creating,
updating and deleting an announcement now require a valid access token, and you
can only modify your **own** announcements. Validation and interactive Swagger
docs are unchanged from hw3.

## Prerequisites

- **Node.js 18+** (ESM, `node --watch`)
- npm

## Tech stack

| Concern        | Choice                                       |
| -------------- | -------------------------------------------- |
| Runtime        | Node.js (ESM — `import` / `export`)          |
| Framework      | Express 5                                    |
| ORM            | Prisma                                       |
| Database       | SQLite                                       |
| Validation     | celebrate (Joi wrapper)                      |
| Auth           | jsonwebtoken (access + refresh), bcrypt      |
| Cookies        | cookie-parser (HttpOnly refresh cookie)      |
| HTTP errors    | http-errors                                  |
| Docs           | swagger-jsdoc + swagger-ui-express           |

## Project structure

```
hw4/
├── prisma/
│   ├── schema.prisma     # Announcement (+ userId), User, RefreshToken
│   ├── client.js         # single shared PrismaClient instance
│   └── seed.js           # seeds 2 users + 12 announcements (split by owner)
├── src/
│   ├── routes/           # paths only (+ Swagger JSDoc): announcements, auth
│   ├── controllers/      # request handling logic: announcements, auth
│   ├── validators/       # celebrate schemas: announcements, auth
│   └── middleware/       # authenticate (Bearer JWT)
├── app.js                # entry point: middleware, routes, errors, Swagger
├── requests.http         # REST Client requests for every endpoint
├── .env                  # DATABASE_URL + JWT secrets
└── package.json
```

## Install

```bash
npm install
```

## Environment setup

Copy the example env file and set your own secrets:

```bash
cp .env.example .env
```

`.env`:

```
DATABASE_URL="file:./dev.db"
JWT_SECRET=your_access_token_secret_here
JWT_REFRESH_SECRET=your_refresh_token_secret_here
```

The two JWT secrets are **different** on purpose — the access token (15m) and the
refresh token (7d) are signed and verified with separate keys.

## Database — migrate & seed

Create the SQLite database and the tables, then seed sample data:

```bash
npm run prisma:migrate    # prisma migrate dev (creates dev.db + tables)
npm run seed              # 2 users + 12 announcements split between them
```

(`npm run prisma:generate` regenerates the Prisma Client if needed.)

The seed prints the test credentials it created, e.g.:

```
Test credentials (username / password):
  ivan_petrenko / password123
  olena_koval / secret456
```

## Run

```bash
npm run dev     # node --watch app.js (auto-restart on change)
# or
npm start       # node app.js
```

The server reads `process.env.PORT` and defaults to **3000**:

```bash
PORT=3101 npm start
```

If the port is already in use, the server fails fast with a clear message and exits
with code `1`:

```
✖ Port 3000 is already in use. Stop the other process or run with a different port, e.g. PORT=3001 npm run dev
```

## Endpoints

| Method | Path                 | Description                                   | Auth | Success |
| ------ | -------------------- | --------------------------------------------- | ---- | ------- |
| POST   | `/auth/register`     | Register, returns user + token pair           | no   | 201     |
| POST   | `/auth/login`        | Login, returns user + token pair              | no   | 200     |
| POST   | `/auth/refresh`      | Rotate tokens (cookie or body refresh token)  | no   | 200     |
| POST   | `/auth/logout`       | Invalidate refresh token                      | yes  | 200     |
| GET    | `/auth/me`           | Current user (no password)                    | yes  | 200     |
| GET    | `/announcements`     | List with `search`, `sort`, `page` (10/page)  | no   | 200     |
| GET    | `/announcements/:id` | Get one by id                                 | no   | 200     |
| POST   | `/announcements`     | Create (validated body), sets owner           | yes  | 201     |
| PATCH  | `/announcements/:id` | Partial update (own record only)              | yes  | 200     |
| DELETE | `/announcements/:id` | Delete (own record only)                      | yes  | 204     |

### Authentication

- **Register / login** return `{ user, accessToken, refreshToken }`. The password
  is hashed with bcrypt and **never** returned.
- Send the access token as `Authorization: Bearer <accessToken>` on protected
  routes. Missing or invalid token → **401**.
- The refresh token is also set as an **HttpOnly cookie** and persisted in the
  database. `POST /auth/refresh` reads it from the cookie first, then from the
  request body, **rotates** it (old token is deleted, a new one with a fresh
  `jti` is issued) and returns a new pair. Reusing a rotated token → **401**.
- **Ownership:** `PATCH` / `DELETE` load the record first; editing or deleting an
  announcement you don't own → **403 Access denied**.

### List query parameters

- `search` — case-insensitive substring match on `title` (optional). Case folding
  is **Unicode-aware**, so it works for Cyrillic as well as Latin (e.g. `Ноутбук`,
  `НОУТБУК` and `ноутбук` all match the same records).
- `sort` — `newest` (default, `createdAt desc`) or `oldest` (`createdAt asc`)
- `page` — page number `> 0` (10 items per page)

> **Why search is folded in JS:** SQLite's `LIKE`/`LOWER` only case-fold ASCII, and
> Prisma's `mode: 'insensitive'` is unsupported on SQLite. So when `search` is present
> the controller fetches the (small) dataset and filters with `String.toLowerCase()`,
> which is Unicode-aware. The no-search path keeps the efficient
> `Promise.all(findMany skip/take, count)` query.

### Validation rules

Announcement body (`POST` / `PATCH`):

- `title` — string, 5–100 chars
- `description` — string, min 10 chars
- `price` — number, > 0
- `category` — one of `sale | service | job | other`
- `contactInfo` — string, min 5 chars

For `POST` all fields are **required**; for `PATCH` all are **optional** but at
least one must be present (empty `{}` → 400).

Auth body:

- `register` — `username` 3–30 chars, `password` min 6 chars, `name` min 2 chars
- `login` — `username`, `password` (both required)

### Errors

- Invalid input (celebrate) → **400**
- Missing / invalid / expired token → **401**
- Editing or deleting another user's record → **403**
- Record not found (Prisma `P2025`) → **404**
- Duplicate username on register → **409**

## Swagger docs

Interactive API documentation (including the `bearerAuth` security scheme) is
served at:

```
http://localhost:3000/api-docs
```

---

## How to test manually

### a) Swagger UI

1. Start the server: `npm run dev`.
2. Open **http://localhost:3000/api-docs** in a browser.
3. Register or login, click **Authorize**, paste the `accessToken`, then exercise
   the protected endpoints with **Try it out**.

### b) `requests.http` via the VS Code REST Client

1. Install the **REST Client** VS Code extension (`humao.rest-client`).
2. Open [`requests.http`](./requests.http).
3. Click **Send Request** top to bottom. It registers two users, logs them in,
   reads announcements publicly, then exercises the protected mutations including
   the no-token **401** and the foreign-record **403** cases.

> **No hard-coded ids:** protected single-item requests reuse the id returned by the
> named **create** request, and tokens come from the named **login** responses, so
> send those first. The only literal id is `999999`, used for the "not found → 404"
> cases.

### c) curl walkthrough (auth + ownership)

Server on the default port 3000. `-i` shows the status line; `-c`/`-b` persist the
HttpOnly refresh cookie in a jar.

```bash
# --- Register user 1 → 201 + tokens (NO password in the response) -----------
curl -i -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{ "username": "alice_demo", "password": "password123", "name": "Alice Demo" }'

# --- Register the SAME username again → 409 ---------------------------------
curl -i -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{ "username": "alice_demo", "password": "password123", "name": "Alice Demo" }'

# --- Register user 2 (a different owner, for the 403 case) → 201 ------------
curl -i -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{ "username": "bob_demo", "password": "password456", "name": "Bob Demo" }'

# --- Login user 1 → 200; save the access token to a shell variable ----------
ALICE=$(curl -s -c alice.cookies -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{ "username": "alice_demo", "password": "password123" }' \
  | node -e "process.stdin.on('data',d=>console.log(JSON.parse(d).accessToken))")

# --- Login with wrong password → 401 "Invalid credentials" ------------------
curl -i -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{ "username": "alice_demo", "password": "wrong-password" }'

# --- Login user 2 → 200; save its token -------------------------------------
BOB=$(curl -s -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{ "username": "bob_demo", "password": "password456" }' \
  | node -e "process.stdin.on('data',d=>console.log(JSON.parse(d).accessToken))")

# --- GET /auth/me with a token → 200 (no password) --------------------------
curl -i http://localhost:3000/auth/me -H "Authorization: Bearer $ALICE"

# --- GET /auth/me without a token → 401 -------------------------------------
curl -i http://localhost:3000/auth/me

# --- Public reads still work without a token --------------------------------
curl -i http://localhost:3000/announcements
curl -i "http://localhost:3000/announcements?search=Ноутбук"

# --- Create without a token → 401 -------------------------------------------
curl -i -X POST http://localhost:3000/announcements \
  -H "Content-Type: application/json" \
  -d '{ "title": "No token", "description": "should be rejected", "price": 100, "category": "other", "contactInfo": "0991234567" }'

# --- Create with user 1's token → 201 (stores userId) -----------------------
curl -i -X POST http://localhost:3000/announcements \
  -H "Authorization: Bearer $ALICE" \
  -H "Content-Type: application/json" \
  -d '{ "title": "Продам велосипед Trek", "description": "Гірський велосипед у відмінному стані", "price": 9500, "category": "sale", "contactInfo": "0991234567" }'

# --- User 2 tries to PATCH user 1's announcement (id from the create) → 403 -
curl -i -X PATCH http://localhost:3000/announcements/13 \
  -H "Authorization: Bearer $BOB" \
  -H "Content-Type: application/json" \
  -d '{ "price": 1 }'

# --- User 2 tries to DELETE user 1's announcement → 403 ---------------------
curl -i -X DELETE http://localhost:3000/announcements/13 \
  -H "Authorization: Bearer $BOB"

# --- Refresh via the HttpOnly cookie → 200 (rotated pair) -------------------
curl -i -b alice.cookies -c alice.cookies -X POST http://localhost:3000/auth/refresh

# --- Logout (protected) → 200; deletes refresh + clears cookie --------------
curl -i -X POST http://localhost:3000/auth/logout -H "Authorization: Bearer $ALICE"
```

> Reset to a clean seed at any time with `npm run prisma:migrate && npm run seed`.
