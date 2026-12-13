# 📡 FocusFlow API Documentation

> FocusFlow is **multi-user**: every task, project, focus session and statistic
> belongs to exactly one account. All `/api/v1` endpoints below (except
> `/auth/register` and `/auth/login`) require a Bearer token and only ever
> return rows owned by the authenticated user.
>
> Registration is invite-only. The **first** account claims the pre-existing
> workspace (all rows created before auth existed) using
> `AUTH_BOOTSTRAP_TOKEN`; later accounts need `AUTH_INVITE_CODE`.

Base URL: `http://localhost:4000/api/v1` (development)  
Production: `https://focusflow-api-6a4f.onrender.com/api/v1`

## Authentication

All protected endpoints require a JWT token in the Authorization header:

```
Authorization: Bearer YOUR_ACCESS_TOKEN
```

Tokens expire after `JWT_EXPIRES_IN` (default `7d`). Changing the password
increments the account's token version, invalidating every previously issued
token.

---

## Authentication Endpoints

### Register

**POST** `/auth/register`

Creates an account and returns a token. The first registration (while the
legacy workspace is unclaimed) requires the bootstrap token; every later one
requires the invite code.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePassword123",
  "name": "John Doe",
  "accessCode": "bootstrap-or-invite-code"
}
```

`name` is optional, `password` must be 8–128 characters.

**Response:** `201 Created`
```json
{
  "user": {
    "id": "clx123abc",
    "email": "user@example.com",
    "name": "John Doe",
    "createdAt": "2024-03-20T10:00:00.000Z"
  },
  "token": "eyJhbGc...",
  "expiresAt": "2024-03-27T10:00:00.000Z"
}
```

Errors: `403 Invalid access code` for a wrong code, `409` if the email is
already registered, `503` when production has no code configured.

### Login

**POST** `/auth/login`

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePassword123"
}
```

**Response:** `200 OK` — same shape as register (`user`, `token`,
`expiresAt`). Wrong credentials return `401 Invalid email or password`.

### Current User

**GET** `/auth/me`

**Headers:** `Authorization: Bearer TOKEN`

**Response:** `200 OK`
```json
{
  "data": {
    "id": "clx123abc",
    "email": "user@example.com",
    "name": "John Doe",
    "createdAt": "2024-03-20T10:00:00.000Z"
  }
}
```

### Update Profile

**PATCH** `/auth/me`

**Headers:** `Authorization: Bearer TOKEN`

**Request Body:**
```json
{
  "name": "Jane Doe"
}
```

**Response:** `200 OK`
```json
{
  "data": {
    "id": "clx123abc",
    "email": "user@example.com",
    "name": "Jane Doe",
    "createdAt": "2024-03-20T10:00:00.000Z"
  }
}
```

### Change Password

**POST** `/auth/change-password`

**Headers:** `Authorization: Bearer TOKEN`

**Request Body:**
```json
{
  "currentPassword": "SecurePassword123",
  "newPassword": "EvenBetterPassword456"
}
```

**Response:** `200 OK` — a fresh token. All other devices are signed out
because the token version changed.

---

## Task Endpoints

### Get Tasks

**GET** `/tasks?page=1&limit=20&status=ACTIVE&priority=HIGH`

**Query Parameters:**
- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 20, max: 100)
- `status` (optional): ACTIVE | COMPLETED
- `priority` (optional): LOW | MEDIUM | HIGH
- `sortBy` (optional): createdAt | dueDate | priority (default: createdAt)

**Response:** `200 OK`
```json
{
  "data": [
    {
      "id": "clx456def",
      "title": "Complete project proposal",
      "dueDate": "2024-03-25T00:00:00.000Z",
      "priority": "HIGH",
      "status": "ACTIVE",
      "createdAt": "2024-03-20T10:00:00.000Z",
      "focusSessionsCount": 3
    }
  ],
  "meta": {
    "total": 42,
    "page": 1,
    "limit": 20,
    "totalPages": 3
  }
}
```

### Get Next Task

**GET** `/tasks/next`

Returns the next task to work on based on smart prioritization.

**Response:** `200 OK`
```json
{
  "id": "clx456def",
  "title": "Complete project proposal",
  "dueDate": "2024-03-25T00:00:00.000Z",
  "priority": "HIGH",
  "status": "ACTIVE",
  "createdAt": "2024-03-20T10:00:00.000Z",
  "focusSessionsCount": 3
}
```

### Create Task

**POST** `/tasks`

**Request Body:**
```json
{
  "title": "Write documentation",
  "dueDate": "2024-03-30T00:00:00.000Z",
  "priority": "MEDIUM"
}
```

**Response:** `201 Created`
```json
{
  "id": "clx789ghi",
  "title": "Write documentation",
  "dueDate": "2024-03-30T00:00:00.000Z",
  "priority": "MEDIUM",
  "status": "ACTIVE",
  "createdAt": "2024-03-20T11:00:00.000Z",
  "focusSessionsCount": 0
}
```

### Update Task

**PATCH** `/tasks/:id`

**Request Body:**
```json
{
  "title": "Updated title",
  "priority": "HIGH",
  "dueDate": "2024-03-28T00:00:00.000Z"
}
```

**Response:** `200 OK`

### Complete Task

**POST** `/tasks/:id/complete`

**Response:** `200 OK`

### Delete Task

**DELETE** `/tasks/:id`

**Response:** `204 No Content`

---

## Focus Session Endpoints

### Start Session

**POST** `/sessions`

**Request Body:**
```json
{
  "taskId": "clx456def"
}
```

**Response:** `201 Created`
```json
{
  "id": "cls123abc",
  "taskId": "clx456def",
  "startedAt": "2024-03-20T14:00:00.000Z",
  "endedAt": null,
  "duration": 0,
  "completed": false,
  "pausedAt": null,
  "lastResumedAt": "2024-03-20T14:00:00.000Z",
  "accumulatedSeconds": 0,
  "task": {
    "id": "clx456def",
    "title": "Complete project proposal",
    "priority": "HIGH"
  }
}
```

Returns `409` if another session is already active. Sessions left open for
longer than `SESSION_MAX_HOURS` (default 6) are auto-closed first.

### Get Active Session

**GET** `/sessions/active`

**Response:** `200 OK`
```json
{ "data": { "id": "cls123abc", "endedAt": null, "pausedAt": null } }
```

Returns `{ "data": null }` when there is no open session.

### Pause Session

**POST** `/sessions/:id/pause`

Accumulates focused seconds and stops counting time. Idempotent.

### Resume Session

**POST** `/sessions/:id/resume`

Resumes counting focused seconds. Idempotent.

### Complete Session

**POST** `/sessions/:id/complete`

**Request Body (optional):**
```json
{ "completed": true }
```

`completed: false` marks a stopped/interrupted session. `duration` contains
only actually focused seconds (pauses excluded).

### Get Sessions

**GET** `/sessions?page=1&limit=20&taskId=clx456def`

**Response:** `200 OK`
```json
{
  "data": [],
  "meta": { "total": 0, "page": 1, "limit": 20, "totalPages": 0, "hasMore": false }
}
```

---

## Statistics Endpoints

### Get Daily Stats

**GET** `/stats/daily?date=2024-03-20`

**Query Parameters:**
- `date` (optional): YYYY-MM-DD format (default: today)

**Response:** `200 OK`
```json
{
  "id": "cld123xyz",
  "userId": "clx123abc",
  "date": "2024-03-20",
  "tasksCompleted": 5,
  "focusSessions": 8,
  "focusMinutes": 200,
  "streakCount": 12
}
```

### Get Streak

**GET** `/stats/streak`

**Response:** `200 OK`
```json
{
  "streak": 12,
  "bestStreak": 21
}
```

### Get Weekly Summary

**GET** `/stats/weekly`

**Response:** `200 OK`
```json
{
  "totalTasksCompleted": 28,
  "totalFocusSessions": 42,
  "totalSessions": 42,
  "totalFocusMinutes": 1050,
  "totalFocusHours": 17.5,
  "averageTasksPerDay": 4,
  "averageFocusMinutesPerDay": 150,
  "days": [
    { "date": "2024-03-14", "tasksCompleted": 3, "focusSessions": 5, "focusMinutes": 120, "streakCount": 12 }
  ],
  "dailyBreakdown": []
}
```

### Get Monthly Summary

**GET** `/stats/monthly?year=2024&month=3`

**Response:** `200 OK`
```json
{
  "year": 2024,
  "month": 3,
  "totalTasksCompleted": 90,
  "totalFocusSessions": 120,
  "totalSessions": 120,
  "totalFocusMinutes": 3600,
  "totalFocusHours": 60,
  "productiveDays": 20,
  "priorityBreakdown": { "LOW": 10, "MEDIUM": 40, "HIGH": 40 },
  "days": [],
  "dailyBreakdown": []
}
```

---

## User Endpoints

### Get Profile

**GET** `/users/me`

**Response:** `200 OK`
```json
{
  "id": "clx123abc",
  "email": "user@example.com",
  "name": "John Doe",
  "proStatus": false,
  "createdAt": "2024-03-01T00:00:00.000Z",
  "lastActiveAt": "2024-03-20T14:30:00.000Z",
  "_count": {
    "tasks": 42,
    "sessions": 156
  }
}
```

### Update Profile

**PATCH** `/users/me`

**Request Body:**
```json
{
  "name": "Jane Doe",
  "email": "newemail@example.com"
}
```

**Response:** `200 OK`

### Change Password

**POST** `/users/change-password`

**Request Body:**
```json
{
  "currentPassword": "OldPassword123",
  "newPassword": "NewSecurePassword456"
}
```

**Response:** `200 OK`

### Delete Account

**DELETE** `/users/me`

**Request Body:**
```json
{
  "password": "MyPassword123"
}
```

**Response:** `200 OK`

---

## Error Responses

### 400 Bad Request
```json
{
  "error": "Validation failed",
  "details": [
    {
      "field": "email",
      "message": "Invalid email format"
    }
  ]
}
```

### 401 Unauthorized
```json
{
  "error": "Invalid credentials"
}
```

### 403 Forbidden
```json
{
  "error": "This feature requires a Pro subscription"
}
```

### 404 Not Found
```json
{
  "error": "Resource not found"
}
```

### 429 Too Many Requests
```json
{
  "error": "Too many requests, please try again later",
  "retryAfter": 60
}
```

### 500 Internal Server Error
```json
{
  "error": "Internal server error"
}
```

---

## Rate Limits

- **Auth endpoints**: 5 requests / 15 minutes
- **API endpoints**: 100 requests / minute
- **Pro users**: 500 requests / minute

Rate limit info in response headers:
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1616161616
```

---

## Pagination

Paginated endpoints return:
```json
{
  "data": [...],
  "meta": {
    "total": 100,
    "page": 1,
    "limit": 20,
    "totalPages": 5
  },
  "links": {
    "self": "/api/v1/tasks?page=1&limit=20",
    "next": "/api/v1/tasks?page=2&limit=20",
    "prev": null
  }
}
```

---

## Health Check

**GET** `/health`

**Response:** `200 OK`
```json
{
  "status": "ok",
  "timestamp": "2024-03-20T14:30:00.000Z",
  "uptime": 3600
}
```

**GET** `/health/ready`

**Response:** `200 OK`
```json
{
  "status": "ready",
  "checks": {
    "database": "ok",
    "cache": "ok"
  }
}
```

---

## Postman Collection

Import the Postman collection: `docs/FocusFlow.postman_collection.json`

---

**Need help?** Open an issue on GitHub!
