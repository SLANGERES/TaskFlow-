# Multi-Tenant TaskFlow Backend Service

TaskFlow is a production-ready, highly secure, multi-tenant task management backend built with Node.js, Fastify, TypeScript, Prisma ORM, PostgreSQL, Redis, BullMQ, Zod, and JWT.

---

## 🏗️ Architecture & Decoupled Design

The service implements a clean, decoupled layered architecture:
```
Route (Fastify) 
  ↓ [Validate request input via Zod, Extract Tenant Context]
Controller
  ↓ [Extracts params/body, decouples from Fastify request object]
Service
  ↓ [Core business logic, verifies tenant scope]
Repository
  ↓ [Encapsulates Prisma queries, enforces organization_id boundaries]
Prisma Client / PostgreSQL
```

### 🔒 Strict Multi-Tenancy
* **Spoof-Proof**: Every request context is resolved from the user's cryptographically signed JWT. The client-provided `orgId` is never trusted.
* **Logical Isolation**: Every query in the repository tier strictly filters on `organizationId`. If a user attempts to read or modify a resource outside their tenant, they receive a `404 Not Found` rather than leaking existence.
* **Soft Deletes**: Deleting projects or tasks updates `deleted_at` instead of removing database records. All standard queries automatically filter out soft-deleted records.

### 🔄 Database & Queue Consistency (Transactional Outbox)
To solve the non-atomic nature of database commits and queue enqueues, this project implements the **Transactional Outbox Pattern**:
1. Within a database transaction, the primary record (e.g. task assignment) and a pending notification job in the `outbox_jobs` table are committed atomically.
2. If the transaction commits, a post-commit hook immediately enqueues the job to BullMQ.
3. If the immediate enqueuing fails or the server crashes, a background outbox poller checks for any stuck `PENDING` outbox records and enqueues them.
4. The worker processes the job and updates the database outbox record status to `COMPLETED` or `FAILED`.
5. **Idempotency**: The Outbox Job UUID is passed as the BullMQ `jobId` to guarantee at-most-once/at-least-once queue delivery with no duplicate runs.

---

## 🛠️ Setup & Local Running Instructions

### Prerequisites
- Node.js (v18+)
- Docker and Docker Compose (to run Postgres & Redis containers)

### 1. Environment Variables Configuration
Create a `.env` file at the root of the project (template provided in `.env.example`):
```env
PORT=4000
NODE_ENV=development
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/taskflow?schema=public"
REDIS_URL="redis://localhost:6379"
JWT_SECRET="super-secret-development-jwt-key-replace-in-production"
JWT_REFRESH_SECRET="super-secret-development-refresh-jwt-key-replace-in-production"
BCRYPT_SALT_ROUNDS=12

# SMTP Configuration (For email notifications)
SMTP_HOST="smtp.ethereal.email"
SMTP_PORT=587
SMTP_USER="your-smtp-username"
SMTP_PASS="your-smtp-password"
SMTP_FROM="noreply@taskflow.local"
```
> **Tip for Local SMTP Testing**: You can sign up for a free developer inbox at [Ethereal Email](https://ethereal.email/) to get instant credentials, or spin up Maildev/Mailpit locally.

### 2. Install Dependencies
```bash
npm install
```

### 3. Spin Up Postgres & Redis
Start the PostgreSQL and Redis containers using Docker Compose:
```bash
docker compose up -d postgres redis
```

### 4. Database Migrations & Client Generation
Run the following to sync the database schema and generate the Prisma client:
```bash
npx prisma db push
```

### 5. Seed the Database
Populate the database with realistic organizations, users, projects, tasks, assignments, and comments:
```bash
npm run prisma:seed
```

### 6. Run the REST API & BullMQ Worker

* **Run REST API (Development Mode)**:
  ```bash
  npm run dev
  ```
  The API server will listen on `http://localhost:4000`.

* **Run BullMQ Worker (Processes email notifications and runs the outbox poller)**:
  ```bash
  npm run worker
  ```

---

## 🧪 Testing

We use **Vitest** for integration testing. Every test suite runs against an isolated, clean state of the local database:

Run the integration test suite:
```bash
npm run test
```

Verify TypeScript compilation/typechecking:
```bash
npm run lint
```

---

## 📖 Swagger Interactive API Docs & Postman Collection

- **Swagger UI**: Once the API server is running, navigate to `http://localhost:4000/docs` to view the interactive OpenAPI documentation and test the routes directly from the browser.
- **Postman Collection**: Import the `taskflow.postman_collection.json` file located at the root of the project to test all endpoints.

---

## 📂 Key API Endpoints & New Features

### Auth Endpoints
* `POST /auth/register` - Create user and organization.
* `POST /auth/login` - Authenticate credentials and return access + refresh tokens.
* `POST /auth/refresh` - Refresh access tokens with token rotation and reuse detection.
* `POST /auth/logout` - Revoke current refresh token.
* `POST /auth/logout-all` [NEW] - Revoke all active refresh tokens for the user across all devices.

### Tasks Endpoints
* `GET /tasks` - Fetch and filter tasks. Supports full-text search using `?q=searchterm` (queries both title and description using PostgreSQL native text indexes).
* `POST /tasks` - Create a task.
* `PATCH /tasks/bulk-status` [NEW] - Update the status of multiple tasks simultaneously.
* `POST /tasks/:id/assign` - Assign a user to a task (creates database record + schedules email dispatch atomically via outbox pattern).
* `DELETE /tasks/:id` - Soft deletes the task.

### Projects Endpoints
* `GET /projects` - List organization projects.
* `POST /projects` - Create a new project.
* `DELETE /projects/:id` - Soft deletes the project.
