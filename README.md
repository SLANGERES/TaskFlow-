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
```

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
Run migrations to create the database schema:
```bash
npx prisma migrate dev --name init
```

### 5. Seed the Database
Populate the database with realistic organizations, users, projects, tasks, assignments, and comments:
```bash
npm run prisma:seed
```

### 6. Run the REST API & BullMQ Worker

- **Run REST API (Development Mode)**:
  ```bash
  npm run dev
  ```
  The API server will listen on `http://localhost:4000`.

- **Run BullMQ Worker (Development Mode)**:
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

## 📂 Project Structure

```
src/
  ├── app/
  │     └── app.ts            # Fastify application setup
  ├── config/
  │     └── index.ts          # Environment configuration & Zod validations
  ├── common/
  │     ├── errors/           # Custom AppError classes
  │     └── middleware/       # JWT auth, RBAC authorization, and error formatting
  ├── infrastructure/
  │     ├── database/         # Prisma client connection
  │     ├── redis/            # Redis client
  │     └── queue/            # BullMQ definition & transactional outbox poller
  ├── modules/
  │     ├── auth/             # Registration, login, and refresh token rotation logic
  │     ├── projects/         # Projects CRUD with scope checks
  │     ├── tasks/            # Tasks CRUD, filters, cursor pagination, and assignments
  │     ├── comments/         # Task comments
  │     └── dashboard/        # Organization metrics summary
  ├── server.ts               # REST API entrypoint
  └── worker.ts               # BullMQ worker entrypoint
```

## 📖 Swagger Interactive API Docs & Postman Collection

- **Swagger UI**: Once the API server is running, navigate to `http://localhost:4000/docs` to view the interactive OpenAPI documentation.
- **Postman Collection**: Import the [`taskflow.postman_collection.json`](file:///Users/slangeres/Workspace/Assignment/taskflow.postman_collection.json) file located at the root of the project to test all endpoints.

---

## 🐋 Production Deployment (Docker Compose)

To build and boot the entire stack (Postgres + Redis + API + Worker) inside Docker:
```bash
docker compose up --build
```
This multi-stage Docker build produces small, lightweight production images.
