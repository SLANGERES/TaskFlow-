# System Architecture Document

This document provides a high-level overview of the TaskFlow backend system architecture, components, data flows, and critical design patterns.

---

## 🏗️ Architectural Pattern
The application follows a clean, decoupled **Layered Architecture**. By separating concerns, each layer only interacts with its immediate neighbors, leading to an easily testable, highly maintainable codebase:

```
                  ┌──────────────────────┐
                  │   HTTP Requests      │
                  └──────────┬───────────┘
                             │
                             ▼
                  ┌──────────────────────┐
                  │    Routing Layer     │  ◄── [Zod Request Validations]
                  └──────────┬───────────┘  ◄── [Tenant Context Resolution]
                             │
                             ▼
                  ┌──────────────────────┐
                  │   Controller Layer   │  ◄── [Decoupled Request Mapping]
                  └──────────┬───────────┘
                             │
                             ▼
                  ┌──────────────────────┐
                  │    Service Layer     │  ◄── [Core Business Logic]
                  └──────────┬───────────┘  ◄── [Tenant & Scope Authorization]
                             │
                             ▼
                  ┌──────────────────────┐
                  │   Repository Layer   │  ◄── [Database Queries (Prisma)]
                  └──────────┬───────────┘  ◄── [Organization Isolation Enforced]
                             │
                             ▼
                  ┌──────────────────────┐
                  │ Database / PostgreSQL│
                  └──────────────────────┘
```

### Components
1. **Routing Layer (`src/modules/*/routes/*`)**:
   - Matches incoming Fastify requests.
   - Enforces validation schemas using **Zod**.
   - Resolves tenant context (the user's organization) from the JWT.
2. **Controller Layer (`src/modules/*/controllers/*`)**:
   - Extracts data from Fastify inputs and passes plain objects to services.
   - Keeps the core business logic uncoupled from the web framework (Fastify).
3. **Service Layer (`src/modules/*/services/*`)**:
   - Contains core business logic rules.
   - Coordinates cross-entity tasks and validation.
4. **Repository Layer (`src/modules/*/repositories/*`)**:
   - Houses database queries using the **Prisma ORM**.
   - Asserts tenant isolation on every read/write query.

---

## 🔒 Multi-Tenant Security & Isolation
The application is a **shared database, shared schema** multi-tenant system. 

```
                                  ┌─── Org A ───► Repository Query (org_id = 'A') ───► isolated data
User JWT ──► Tenant Context ──────┼─── Org B ───► Repository Query (org_id = 'B') ───► isolated data
                                  └─── Org C ───► Repository Query (org_id = 'C') ───► isolated data
```

To ensure spoof-proof tenant isolation:
- **No Spoofing**: Users do not supply `orgId` as request query parameters. Instead, it is cryptographically resolved from their signed JWT token.
- **Strict Query Filtering**: All repository queries strictly filter on `organizationId`. If a user attempts to read or mutate a resource belonging to another organization, the query fails or returns a `404 Not Found` (to avoid leaking existence).
- **Scope Verification**: Role-Based Access Control (RBAC) is enforced at the route level to restrict actions like task assignments, deletions, or tenant management to authorized roles (e.g., `org_admin`).

---

## 🔄 Reliable Data Processing (Transactional Outbox)
To avoid inconsistencies when committing database changes and publishing to external queues (e.g., when database commits succeed but Redis/BullMQ is down), TaskFlow implements the **Transactional Outbox Pattern**:

```
[Service Logic] ──► 1. Start Database Transaction
                         │
                         ├──► Insert Task Assignment
                         ├──► Insert OutboxJob (Status: 'PENDING')
                         │
                    2. Commit Transaction (Atomic)
                         │
                         ▼
                    3. Post-Commit Hook (Immediate enqueue)
                         │
                         ├──► Enqueue to BullMQ
                         │      │
                         │      ├──► (Success) ──► Outbox status: 'PROCESSING'
                         │      └──► (Fail) ─────► Remains 'PENDING'
                         │
                    4. Periodic Outbox Poller (Rescue loop)
                         │
                         └──► Re-fetch 'PENDING' jobs ──► Enqueue to BullMQ
                                                            │
                                                            ▼
                                                     [BullMQ Worker]
                                                            │
                                                            ├──► Consumes Job
                                                            ├──► Sends SMTP Email
                                                            └──► Marks Outbox: 'COMPLETED'
```

### Components:
* **`OutboxJob` Table**: Stores records of pending operations that need asynchronous delivery (like assignment emails).
* **Immediate Hook**: Enqueues to the queue immediately after a successful API write.
* **Poller**: A background process that polls for `PENDING` outbox records every few seconds to rescue any enqueuing failures.
* **Idempotency**: The Outbox Job UUID is used as the BullMQ `jobId`. BullMQ automatically discards any incoming jobs with duplicate IDs, ensuring at-most-once/at-least-once processing without side effects.
