# ContractHub

This is my Contract Management Dashboard for the full stack assignment.

You can create contracts, move them from Draft to Active to Executed to Expired, search and filter them, and see every change that was made to a contract (who changed what and when).

![Dashboard](docs/screenshots/dashboard.png)

## Tech stack

- Frontend: Next.js 16, TypeScript, Tailwind CSS, Zustand
- Backend: Node.js, Express
- Database: MongoDB (with Mongoose)
- Cache: Redis (if Redis is not running, it uses a simple in-memory cache)
- Live updates: Socket.io
- Others: Zod for validation, pino for logs, Swagger for API docs, pdfkit for PDF export

## How to run it

### With Docker

```bash
docker compose up --build
```

Then in another terminal, add some demo data:

```bash
docker compose exec backend npm run seed
```

Open http://localhost:3000

### Without Docker

You need Node 20+ and MongoDB. Redis is optional.

Backend:

```bash
cd backend
cp .env.example .env
npm install
npm run seed -- --fresh
npm run dev
```

Frontend (in a new terminal):

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

Open http://localhost:3000

A note about MongoDB: I run it as a single node replica set so I can use transactions. If your MongoDB is a normal standalone one, just remove `?replicaSet=rs0` from `MONGO_URI` in the `.env` file. The app will still work, it just won't use transactions.

If you want a replica set locally:

```bash
mongod --replSet rs0 --dbpath <some-folder>
mongosh --eval "rs.initiate()"
```

### Demo logins

| Role | Email | Password |
| --- | --- | --- |
| Admin | admin@example.com | Admin@123 |
| User | riya@example.com | User@1234 |
| User | karan@example.com | User@1234 |

There are buttons on the login page that fill these in for you.

## What's in it

**Login and roles**

- Signup and login. The token is stored in an httpOnly cookie, so JavaScript in the page can't read it.
- Two roles: admin and user. Anyone who signs up becomes a normal user. An admin can make someone else admin from the Users page.

**Who can do what**

- An admin can see and edit every contract.
- A user can see and edit the contracts they created.
- If a user's email is added as a party on someone else's contract, they can see it but can't edit it.
- Only admins can see deleted contracts and bring them back.

**Contracts**

- A contract has a title, description, parties (name, email, role), start date, end date and status.
- Delete doesn't really delete. It just moves the contract to Trash.
- Status can only move in certain ways:
  - Draft → Active
  - Active → Executed, Expired, or back to Draft
  - Executed → Expired
  - Expired is the end, it can't move anywhere
- To make a contract Active or Executed it needs both dates and at least 2 parties.
- Once a contract is Executed or Expired, you can't edit its details anymore. Only the status can change.
- A small job runs every hour and marks contracts as Expired once their end date has passed.

**Contracts list page**

- Pages come from the backend (it doesn't load everything at once).
- Search by title or party name. It waits a bit while you type before searching, so it doesn't send a request on every key.
- Filter by status and by a date range.
- Sort by created date, updated date, title or end date.
- The filters are saved in the URL, so if you refresh or share the link, they stay.
- Export the list as a CSV file (it uses whatever filters you have on).

**Contract detail page**

- All the info, plus a little progress bar that shows which status it's at.
- Activity tab: a timeline of everything that happened (created, edited, status changed, deleted, restored).
- Versions tab: every save makes a new version. You can open any old version, see what changed from the one before, or pick any two versions and compare them. Text that was added shows in green and removed text in red.
- Download the contract as a PDF.

**When two people edit at the same time**

Every contract has a version number. When you save, the app sends the version number you were looking at. If someone else saved after you opened the page, the save is rejected and you get a popup. You can either load their latest copy or save your changes on top of theirs.

**Live updates**

If someone changes a contract, other people see it right away. The list and dashboard refresh themselves, a small popup says who changed what, and if you have that contract open you get a message saying your copy is old, with a Reload button.

## How the code is laid out

The frontend calls `/api/...` on its own address and Next.js passes it on to the Express server. This way the login cookie works without any cross-site setup.

The backend is split into layers, and each one does one thing:

- `routes` - which URL goes to which function
- `middlewares` - login check, role check, input validation, rate limits, error handling
- `controllers` - read the request and send the response
- `services` - the actual rules (permissions, status rules, versions, cache, live events)
- `repositories` - the only place that talks to the database
- `validators` - the input rules (Zod)
- `models` - database schemas and indexes

```
backend/src
  config/        env, db, logger, cache
  models/
  repositories/
  services/
  controllers/
  routes/
  middlewares/
  validators/
  utils/         status rules, diff, error class
  socket/        socket.io
  jobs/          expiry job
  docs/          swagger file

frontend/src
  app/           pages
  components/    screens and small UI pieces (buttons, inputs, modal...)
  hooks/         useApi, useDebounce
  lib/           api client, types, date helpers
  store/         zustand stores (logged in user, live updates)
```

## Database

There are 4 collections:

- `users` - name, email, hashed password, role, active or not
- `contracts` - the contract itself. Parties are saved inside it.
- `contractversions` - a full copy of the contract for every save
- `auditlogs` - one row for every action, used for the activity timeline

**Why some things are inside the contract and some are separate:**

- Parties are saved inside the contract. A contract only has a few parties and you always need them together, so this way one read gets everything. It also makes searching by party name easy.
- Versions and activity logs are in their own collections. They keep growing with every edit, and you only need them on the detail page. If I put them inside the contract, the contract would keep getting bigger and the list page would get slower.
- Users are linked by id (owner, updated by, etc.) because one user is connected to many contracts.

**Indexes I added:**

- contracts: status + created date, updated date, owner, start/end dates, title, party name, party email
- contractversions: contract + version (also unique, so the same version number can't be saved twice)
- auditlogs: contract + date
- users: email (unique)

When I save an update, the contract change, the new version and the activity log are all saved together in one transaction. So you can never end up with an edit that is missing from the history.

## Caching

The list and dashboard results are cached in Redis for 60 seconds. When anything changes, I bump a single counter that is part of every cache key. All the old cache entries then just get ignored and expire on their own, so I don't have to find and delete them one by one.

## Security

- Passwords are hashed with bcrypt
- Login cookie is httpOnly and SameSite=Strict
- Every input is checked with Zod, and extra fields are thrown away (so you can't send things like `role: "admin"` or `owner` yourself)
- Things like `$gt` in the request are removed, so nobody can sneak in database queries
- HTML tags are removed from text
- Search text is escaped before it's used in a regex
- Rate limits, with a stricter one on login and signup
- Helmet, CORS, and a size limit on request bodies
- Login shows the same error for a wrong email and a wrong password
- If you try to open a contract you're not allowed to see, you get "not found", so you can't guess which ids exist
- The CSV export adds a `'` before cells that start with `=`, `+`, `-` or `@`, so Excel won't run them as formulas
- An admin can't remove their own admin role, and there is always at least one admin left

## Errors and logs

Every error comes back in the same format:

```json
{
  "success": false,
  "error": {
    "message": "Validation failed",
    "details": [{ "field": "endDate", "message": "End date must be on or after start date" }],
    "requestId": "..."
  }
}
```

Each request gets an id. It shows up in the logs and in the error response, so it's easy to find what went wrong. Passwords, tokens and cookies are never written to the logs.

## API

Swagger docs: http://localhost:5000/api/docs

You can also import http://localhost:5000/api/docs.json into Postman (Import → Link).

| Method | URL | What it does |
| --- | --- | --- |
| POST | /api/auth/signup | create account |
| POST | /api/auth/login | login |
| POST | /api/auth/logout | logout |
| GET | /api/auth/me | who am I |
| GET | /api/contracts | list (page, limit, search, status, dateField, from, to, sortBy, order, mine, deleted) |
| POST | /api/contracts | create |
| GET | /api/contracts/stats | numbers for the dashboard |
| GET | /api/contracts/export/csv | download CSV |
| GET | /api/contracts/:id | one contract |
| PATCH | /api/contracts/:id | update (send `version`) |
| PATCH | /api/contracts/:id/status | change status (send `status` and `version`) |
| DELETE | /api/contracts/:id | move to trash |
| POST | /api/contracts/:id/restore | bring back from trash (admin) |
| GET | /api/contracts/:id/export/pdf | download PDF |
| GET | /api/contracts/:id/activity | activity timeline |
| GET | /api/contracts/:id/versions | all versions |
| GET | /api/contracts/:id/versions/:version | one version |
| GET | /api/contracts/:id/versions/compare?from=1&to=2 | compare two versions |
| GET | /api/users | list users (admin) |
| PATCH | /api/users/:id | change role or disable a user (admin) |
| GET | /api/health | is the server and db ok |

## Tests

```bash
cd backend
npm test
```

MongoDB needs to be running. The tests use a separate database called `contracts_test` and delete it when they're done.

There are 43 tests. They check login and signup, creating and editing contracts, status rules, versions and compare, two people saving at the same time, who can see and edit what, delete and restore, search, filters, sorting, pagination, the cache, and the CSV export.

I started with Jest, but the MongoDB driver kept failing to connect inside Jest, so I switched to Node's own test runner. I wrote a small `expect` helper so the tests still read the same way.

For the frontend, CI runs lint, a type check and a production build.

## Docker and CI

- `docker-compose.yml` starts MongoDB, Redis, the backend and the frontend.
- `.github/workflows/ci.yml` runs lint and tests for the backend, lint, type check and build for the frontend, and then builds the Docker images.

## Things I'd improve with more time

- Search uses a regex so partial words work (typing "acm" finds "Acme"). It's fine for a few thousand contracts, but for a lot of data I'd switch to MongoDB Atlas Search.
- Pagination uses skip and limit. That's simple and lets you jump to any page number, but it gets slow on very deep pages. Cursor-based pagination would be better there.
- Each version stores the full contract, not just what changed. It takes more space, but showing or comparing any two versions is much simpler.
- If there were many backend servers, I'd add the Socket.io Redis adapter so live updates reach everyone, and move the expiry job to a proper job queue so it only runs once.
- There are no refresh tokens. You log in again after a day. The user is checked on every request though, so if an admin disables someone, it takes effect right away.
- Parties get access just by having their email on the contract. A real app should send them an invite and verify the email.
- Things I skipped: file attachments, e-signatures, email reminders before a contract expires, browser end-to-end tests, dark mode.

## Screenshots

Contracts list

![Contracts](docs/screenshots/contracts.png)

Contract detail

![Detail](docs/screenshots/detail.png)

Comparing two versions

![Diff](docs/screenshots/diff.png)

Activity timeline

![Activity](docs/screenshots/activity.png)

When someone else saved first

![Conflict](docs/screenshots/conflict.png)

Live update message

![Live](docs/screenshots/live-update.png)

Form errors

![Validation](docs/screenshots/new-contract-validation.png)

Users page (admin)

![Users](docs/screenshots/users.png)

On mobile

<img src="docs/screenshots/mobile-contracts.png" width="300" alt="Mobile view" />
