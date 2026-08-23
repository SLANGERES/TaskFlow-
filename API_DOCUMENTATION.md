# API Documentation

The TaskFlow backend service exposes a REST API built with Fastify. All inputs are validated using Zod, and responses are typed.

- **Base URL**: `http://localhost:4000`
- **Interactive Swagger Docs**: Available at `/docs` when the server is running (`http://localhost:4000/docs`).
- **Postman Collection**: Import the `taskflow.postman_collection.json` file located in the project root.

---

## Authentication Endpoints

### 1. Register User & Organization
Creates a new tenant organization and registers the user as the `org_admin`.
* **Method**: `POST`
* **Route**: `/auth/register`
* **Request Body**:
  ```json
  {
    "email": "admin@example.com",
    "password": "Password123!",
    "organizationName": "Acme Corp"
  }
  ```
* **Success Response (`201 Created`)**:
  ```json
  {
    "userId": "d7132fa6-87e2-45e0-9ef2-5b91a7e28989",
    "organizationId": "a98a3b5a-5eb0-4d51-872f-48cf103cf65d"
  }
  ```

### 2. Login User
Authenticates user and returns an access token and a refresh token (via HttpOnly cookies).
* **Method**: `POST`
* **Route**: `/auth/login`
* **Request Body**:
  ```json
  {
    "email": "admin@example.com",
    "password": "Password123!"
  }
  ```
* **Success Response (`200 OK`)**:
  ```json
  {
    "accessToken": "eyJhbGciOi...",
    "user": {
      "id": "d7132fa6-87e2-45e0-9ef2-5b91a7e28989",
      "email": "admin@example.com"
    }
  }
  ```

### 3. Refresh Access Token
Uses the HttpOnly refresh token cookie to get a new short-lived access token.
* **Method**: `POST`
* **Route**: `/auth/refresh`
* **Success Response (`200 OK`)**:
  ```json
  {
    "accessToken": "eyJhbGciOi..."
  }
  ```

---

## Projects Endpoints
*Requires Authorization: `Bearer <accessToken>`*

### 1. Create Project
* **Method**: `POST`
* **Route**: `/projects`
* **Request Body**:
  ```json
  {
    "name": "Website Redesign",
    "description": "Redesigning the corporate website"
  }
  ```
* **Success Response (`201 Created`)**:
  ```json
  {
    "id": "e9324bc9-823e-48a3-92fa-2591a27e9988",
    "name": "Website Redesign",
    "description": "Redesigning the corporate website"
  }
  ```

### 2. List Projects
* **Method**: `GET`
* **Route**: `/projects`
* **Success Response (`200 OK`)**:
  ```json
  [
    {
      "id": "e9324bc9-823e-48a3-92fa-2591a27e9988",
      "name": "Website Redesign",
      "description": "Redesigning the corporate website"
    }
  ]
  ```

---

## Tasks Endpoints
*Requires Authorization: `Bearer <accessToken>`*

### 1. Create Task
* **Method**: `POST`
* **Route**: `/tasks`
* **Request Body**:
  ```json
  {
    "projectId": "e9324bc9-823e-48a3-92fa-2591a27e9988",
    "title": "Setup Server",
    "description": "Deploy Node.js Fastify API",
    "priority": "high",
    "dueDate": "2026-12-31T23:59:59.000Z"
  }
  ```
* **Success Response (`201 Created`)**:
  ```json
  {
    "id": "9392e21b-8b9a-412e-a579-2bb2ff36d6a2",
    "projectId": "e9324bc9-823e-48a3-92fa-2591a27e9988",
    "title": "Setup Server",
    "priority": "high",
    "status": "todo"
  }
  ```

### 2. Assign Task
Assigns a user to the task. Commits task assignment and queues SMTP notification job.
* **Method**: `POST`
* **Route**: `/tasks/:id/assign`
* **Request Body**:
  ```json
  {
    "userId": "d7132fa6-87e2-45e0-9ef2-5b91a7e28989"
  }
  ```
* **Success Response (`200 OK`)**:
  ```json
  {
    "id": "e2ba3fa9-829b-419b-821f-3829b1aaef98",
    "taskId": "9392e21b-8b9a-412e-a579-2bb2ff36d6a2",
    "userId": "d7132fa6-87e2-45e0-9ef2-5b91a7e28989"
  }
  ```

---

## Comments Endpoints
*Requires Authorization: `Bearer <accessToken>`*

### 1. Post Comment
* **Method**: `POST`
* **Route**: `/tasks/:taskId/comments`
* **Request Body**:
  ```json
  {
    "content": "Server is fully deployed and configured."
  }
  ```
* **Success Response (`201 Created`)**:
  ```json
  {
    "id": "18f5d02a-3be9-4b3f-b88a-cc29fb2c58e1",
    "content": "Server is fully deployed and configured.",
    "createdAt": "2026-08-23T23:00:00.000Z"
  }
  ```

---

## Dashboard Endpoints
*Requires Authorization: `Bearer <accessToken>`*

### 1. Summary Metrics
Returns tasks count grouped by status, and overall project counts for the organization.
* **Method**: `GET`
* **Route**: `/dashboard/summary`
* **Success Response (`200 OK`)**:
  ```json
  {
    "totalProjects": 3,
    "totalTasks": 12,
    "tasksByStatus": {
      "todo": 4,
      "in_progress": 5,
      "review": 2,
      "done": 1
    }
  }
  ```
