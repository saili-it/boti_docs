# Boti — School Management Platform

A multi-tenant school management platform: a Fastify/Prisma API backend, shared
domain packages, and a React web portal. **JavaScript only (ESM), no TypeScript.**

---

## 📋 Table of contents

1. [Architecture](#-architecture)
2. [How it works (request lifecycle)](#-how-it-works)
3. [Project layout](#-project-layout)
4. [Prerequisites](#-prerequisites)
5. [Setup](#-setup)
6. [Running](#-running)
7. [API overview](#-api-overview)
8. [Authentication & RBAC](#-authentication--rbac)
9. [Database](#-database)
10. [Testing with Postman](#-testing-with-postman)
11. [Scripts reference](#-scripts-reference)
12. [Adding a new feature module](#-adding-a-new-feature-module)

---

## 🏗 Architecture

The repo is an **npm-workspaces monorepo**. The `backend` is a thin runnable app
that wires together shared **domain packages**. Each package owns one slice of the
product and depends on a shared kernel, `@boti/core`.

```
        backend  (the runnable API server)
       /    |     \
      ▼     ▼      ▼
 @boti/auth   @boti/structure        ← feature packages (metier)
      \         /
       ▼       ▼
        @boti/core                   ← kernel: db, config, errors, auth engine
              │
              ▼
          Prisma  →  PostgreSQL
```

- **`@boti/core`** — the kernel everyone imports. Owns the single Prisma client,
  validated config, typed errors, and the auth engine (JWT + `authenticate`/`authorize`
  guards + the RBAC permission cache). Depends on nothing internal.
- **`@boti/auth`** — authentication (register/login/me) and RBAC administration
  (manage roles & permissions).
- **`@boti/structure`** — the org hierarchy: **Group → School → Site → Class**.
- **`backend`** — registers the security plugins, the core auth plugin, the error
  handler, and mounts every feature's routes under a URL prefix. See
  [`backend/src/app.js`](backend/src/app.js).

### Layered structure inside each package

Every feature package uses the **same three layers**:

```
packages/<feature>/src/
├── routes/     ← HTTP layer:    URL + method + permission guard + (de)serialization
├── services/   ← logic layer:   business rules + Prisma (DB) calls
├── schemas/    ← validation:    Zod schemas for request bodies / queries
└── index.js    ← barrel:        re-exports so the backend imports cleanly
```

`@boti/core` (the kernel) is organized by concern instead:

```
packages/core/src/
├── middleware/  auth.plugin.js          ← JWT + authenticate/authorize decorators
├── services/    password.service.js     ← bcrypt hashing
│               rbac.service.js          ← roles, permissions, runtime cache
├── db/          index.js                ← the single shared PrismaClient
├── config/      index.js                ← env vars validated with Zod
├── errors/      index.js                ← typed errors (Unauthorized, NotFound, …)
└── auth/index.js                        ← barrel for the auth domain
```

**Golden rule:** data flows downward only. Routes never touch the DB directly;
services never touch HTTP (`request`/`reply`). That keeps each layer testable and
swappable.

```
  routes ──▶ services ──▶ Prisma (DB)
     │           │
   uses        uses
     ▼           ▼
  schemas     @boti/core (errors, db, rbac)
```

---

## 🔄 How it works

### Server boot

```
npm run dev:backend
        │
        ▼
backend/src/index.js   1. load .env   2. import & call buildApp()
        │
        ▼
backend/src/app.js  → buildApp()
   1. helmet, cors, rate-limit            (security plugins)
   2. authPlugin                          (JWT + guards, app-wide)
        └─ onReady → loadPermissions()    (warm role→permission cache from DB)
   3. setErrorHandler                     (Zod & typed errors → clean JSON)
   4. mount feature routes under prefixes (see API overview)
        │
        ▼
   app.listen(PORT)
```

### Lifecycle of one request

Example: `POST /api/groups` with a Bearer token.

```
CLIENT ──▶ POST /api/groups  (Authorization: Bearer <jwt> + JSON body)
   │
   ▼ FASTIFY
   1. authenticate            verify JWT → request.user = {sub, role, schoolId}
                              invalid → 401 ✋
   2. authorize('group:write') role has the permission? (checks RBAC cache)
                              no → 403 ✋
   3. route handler           createGroupSchema.parse(body)  bad → 400 (ZodError) ✋
   4.   → groupService.create(body)   business rules + prisma.group.create(...)
   5. reply.code(201).send({ group })
   │
   ▼
CLIENT ◀── 201 + JSON   (or a clean error shaped by setErrorHandler)
```

Every protected endpoint follows the same pipeline:
**authenticate → authorize → validate → service → DB → respond.**

---

## 📁 Project layout

```
boti/
├── backend/                      # Runnable Fastify API server
│   └── src/
│       ├── index.js              # Entry point (loads .env, starts server)
│       └── app.js                # buildApp(): wires plugins + all routes
│
├── packages/
│   ├── core/                     # @boti/core — kernel
│   │   ├── prisma/
│   │   │   ├── schema/           # Multi-file Prisma schema (one file per domain)
│   │   │   │   ├── schema.prisma        # generator + datasource
│   │   │   │   ├── group.prisma  school.prisma  site.prisma
│   │   │   │   ├── class.prisma  level.prisma   academic-year.prisma
│   │   │   │   ├── rbac.prisma   people.prisma
│   │   │   │   └── academics.prisma  communication.prisma
│   │   │   ├── migrations/       # Prisma migration history
│   │   │   └── scripts/seed.js   # Seeds system roles & permissions
│   │   └── src/  (middleware/ services/ db/ config/ errors/ auth/)
│   │
│   ├── auth/                     # @boti/auth — login + RBAC admin
│   │   └── src/  (routes/ services/ schemas/ index.js)
│   │
│   └── structure/               # @boti/structure — group/school/site/class
│       └── src/  (routes/ services/ schemas/ index.js)
│
├── frontend/                     # React + Vite web portal (scaffold)
├── docs/                         # Specs + Postman collection
└── README.md
```

---

## ✅ Prerequisites

- **Node.js 18+** (developed on 22.x)
- **PostgreSQL 14+** running locally (or a reachable connection string)
- **npm** (workspaces; comes with Node)

---

## ⚙️ Setup

All commands run from the **repo root** unless noted.

### 1. Install (once for the whole monorepo)

```bash
npm install
```

Workspaces install all packages and link `@boti/*` together. A `postinstall`
hook runs `prisma generate` automatically.

### 2. Environment variables

```bash
# backend
cp backend/.env.example backend/.env
# frontend
cp frontend/.env.example frontend/.env.local
```

Then edit `backend/.env` — at minimum set `DATABASE_URL` and `JWT_SECRET`:

```ini
DATABASE_URL="postgresql://user:password@localhost:5432/boti_dev"
JWT_SECRET=change_me_to_a_long_random_string
JWT_EXPIRES_IN=7d
PORT=3000
CORS_ORIGIN=http://localhost:3001
LOG_LEVEL=debug
```

### 3. Database: migrate + seed

```bash
# Apply migrations (creates all tables)
npm run prisma:migrate --workspace=@boti/core

# Generate the client (also runs on install)
npm run prisma:generate --workspace=@boti/core

# Seed the 7 system roles + their default permissions
npm run seed --workspace=@boti/core

# Bootstrap a starter Group + School + admin user (+ a few Levels & a current
# AcademicYear) so you can log in and exercise the API immediately.
# Prints the login + useful ids. Email defaults to admin@boti.test; the password
# is taken from ADMIN_PASSWORD, or auto-generated and printed once (required in production).
npm run bootstrap --workspace=@boti/core
```

> The Prisma schema is **multi-file** (`prisma/schema/`). The CLI finds it via the
> `"prisma": { "schema": "prisma/schema" }` field in `packages/core/package.json`.

> ⚠️ Seeding creates **roles**, not users. There is no admin user yet — see
> [Authentication & RBAC](#-authentication--rbac) for how to create the first one.

---

## ▶️ Running

```bash
# Both apps together (backend :3000, frontend :3001)
npm run dev

# Or individually
npm run dev:backend     # http://localhost:3000
npm run dev:frontend    # http://localhost:3001
```

Sanity check once it's up:

```bash
curl http://localhost:3000/health      # → {"status":"ok",...}
curl http://localhost:3000/api/v1      # → {"version":"1.0.0",...}
```

> If you see `EADDRINUSE: ...:3000`, another server is already on the port. Stop
> it before starting a new one.

---

## 🌐 API overview

| Prefix          | Module            | Endpoints |
|-----------------|-------------------|-----------|
| `/health`, `/api/v1` | (backend)    | health & version (public) |
| `/api/auth`     | `@boti/auth`      | `POST /register`, `POST /login`, `GET /me` |
| `/api/admin`    | `@boti/auth`      | `GET /permissions`, `GET/POST /roles`, `GET/DELETE /roles/:id`, `PUT /roles/:id/permissions` |
| `/api/groups`   | `@boti/structure` | full CRUD |
| `/api/schools`  | `@boti/structure` | full CRUD (`?groupId=` filter) |
| `/api/sites`    | `@boti/structure` | full CRUD (`?schoolId=` filter) |
| `/api/levels`   | `@boti/structure` | full CRUD |
| `/api/academic-years` | `@boti/structure` | full CRUD (`?schoolId=` filter) |
| `/api/classes`  | `@boti/structure` | full CRUD (`?schoolId=&siteId=&academicYearId=&levelId=` filters) |

All `/api/auth/me`, `/api/admin/*`, and `/api/{groups,schools,sites,classes}/*`
endpoints require a `Authorization: Bearer <token>` header. Errors come back as
`{ error, message, details? }` with the right HTTP status.

---

## 🔐 Authentication & RBAC

- **Auth:** `POST /api/auth/login` returns a JWT. Send it as `Authorization:
  Bearer <token>` on every protected request. Passwords are bcrypt-hashed.
- **RBAC:** routes guard on **permissions** (e.g. `group:write`), never on roles.
  - The **catalog** of possible permissions lives in code
    ([`rbac.service.js`](packages/core/src/services/rbac.service.js)).
  - The **mapping** of role → permissions lives in the **database** and is
    **admin-editable** via `PUT /api/admin/roles/:id/permissions`.
  - The mapping is cached in memory at boot; editing it calls `refreshPermissions()`
    so changes take effect on the next request — no restart.
- **System roles** (seeded): `admin` (wildcard `*`), `direction`, `teacher`,
  `encadrant`, `accountant`, `transport`, `parent`. These can't be deleted; admins
  can create additional custom roles.

### Creating the first admin

`register` requires an existing `schoolId` (which requires a group), so the very
first admin can't be made through the API alone. Use the bootstrap script:

```bash
npm run bootstrap --workspace=@boti/core
```

It creates a starter Group + School + admin user (and a few Levels + a current
AcademicYear), then prints the login and useful ids. The email defaults to
`admin@boti.test` (override with `ADMIN_EMAIL`); the password comes from
`ADMIN_PASSWORD`, or is auto-generated and printed once if unset (it is **required**
in production — bootstrap refuses to run there without it). It's idempotent, so
re-running is safe.

---

## 🗄 Database

- **ORM:** Prisma · **DB:** PostgreSQL · **client:** one shared instance in
  [`packages/core/src/db/index.js`](packages/core/src/db/index.js).
- **Schema:** split per domain under `packages/core/prisma/schema/`.

Core hierarchy:

```
Group (groupe scolaire)
  └─ School (établissement, can have >1 site)
       └─ Site
            └─ Class  ── also references → Level + AcademicYear
```

Supporting domains: `rbac` (Role, RolePermission), `people` (User, Teacher,
Parent, Student), `academics` (Enrollment, Attendance, Subject, Evaluation,
Grade), `communication` (ChatThread, Message), Tasks.

Common commands (run with `--workspace=@boti/core`):

```bash
npm run prisma:migrate    # create & apply a migration (dev)
npm run prisma:generate   # regenerate the client
npm run prisma:studio     # GUI browser
npm run prisma:push       # push schema without a migration (prototyping)
npm run seed              # seed system roles & permissions
```

---

## 📮 Testing with Postman

A ready-to-import collection lives at
[`docs/boti.postman_collection.json`](docs/boti.postman_collection.json).

1. Import it into Postman.
2. Set the `baseUrl` variable if needed (default `http://localhost:3000`).
3. Run **Auth → Login** — its test script **auto-saves the JWT** to the `token`
   collection variable; collection-level Bearer auth then applies it everywhere.
4. Run the **Structure** requests top-to-bottom — each create saves its id
   (`groupId`, `schoolId`, `siteId`, `classId`) so the next requests chain.

> Login needs an admin user — run `npm run bootstrap --workspace=@boti/core`
> first (email `admin@boti.test`; use the password it prints). `Create class` needs a
> `levelId` and `academicYearId`: either run the **Levels** and **Academic Years**
> create requests first, or use the ids the bootstrap script printed.

---

## 🛠 Scripts reference

### Root (`package.json`)

```bash
npm run dev            # backend + frontend together
npm run dev:backend    # backend only
npm run dev:frontend   # frontend only
npm run build          # build backend + frontend
npm run lint           # lint both
npm run format         # prettier both
```

### `@boti/core`

```bash
npm run prisma:migrate  --workspace=@boti/core
npm run prisma:generate --workspace=@boti/core
npm run prisma:studio   --workspace=@boti/core
npm run prisma:push     --workspace=@boti/core
npm run seed            --workspace=@boti/core
npm run bootstrap       --workspace=@boti/core   # starter group/school/admin + ids
```

### Backend

```bash
npm run dev    --workspace=backend   # node --watch src/index.js
npm run start  --workspace=backend   # production start
```

---

## ➕ Adding a new feature module

To add, say, a `students` feature, follow the established pattern:

1. **Create the package** `packages/students/` with a `package.json`
   (`"name": "@boti/students"`, depend on `@boti/core`).
2. **Add the layers** under `src/`:
   - `schemas/student.schema.js` — Zod schemas for the request bodies.
   - `services/student.service.js` — business logic + Prisma calls; throw typed
     errors from `@boti/core` (`NotFoundError`, `ConflictError`, …).
   - `routes/student.routes.js` — handlers guarded with
     `{ preHandler: [fastify.authenticate, fastify.authorize('student:write')] }`.
   - `index.js` — barrel re-exporting the routes/service/schemas.
3. **Add permissions** to the catalog in
   [`rbac.service.js`](packages/core/src/services/rbac.service.js) and grant them
   in `DEFAULT_ROLE_PERMISSIONS`, then re-seed.
4. **Mount it** in [`backend/src/app.js`](backend/src/app.js):
   `await app.register(studentRoutes, { prefix: '/api/students' });`
5. **Add the dependency** to `backend/package.json`, then `npm install` to link.

---

## 📄 License

MIT
