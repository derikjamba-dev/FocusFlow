# 📡 FocusFlow API Documentation

**Base URL:** `http://localhost:4000/api/v1` (development)
**Production:** `https://focusflow-api-6a4f.onrender.com/api/v1`

> **Note:** This project is designed as a **single-user/local** productivity app.
> Authentication is implemented via JWT, but data is organized by user for
> future multi-user support. The current model works without requiring authentication
> setup for local development.

---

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
  "name": "John Doe",
  "email": "user@example.com",
  "password": "SecurePassword123",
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
- `status` (optional): ACTIVE | COMPLETED | DELETED
- `priority` (optional): LOW | MEDIUM | HIGH
- `projectId` (optional): Filter by project
- `search` (optional): Search in title/description/tags
- `sortBy` (optional): createdAt | updatedAt | dueDate | priority | title | completedAt | sortOrder (default: createdAt)

**Response:** `200 OK`
```json
{
  "data": [
    {
      "id": "clx456def",
      "title": "Complete project proposal",
      "description": "Write the full proposal document",
      "dueDate": "2024-03-25T00:00:00.000Z",
      "priority": "HIGH",
      "status": "ACTIVE",
      "createdAt": "2024-03-20T10:00:00.000Z",
      "updatedAt": "2024-03-20T10:00:00.000Z",
      "completedAt": null,
      "focusSessionsCount": 3,
      "tags": ["work", "proposal"],
      "sortOrder": 0,
      "recurrence": "NONE",
      "projectId": "clx789ghi",
      "parentId": null,
      "project": {
        "id": "clx789ghi",
        "name": "Work",
        "color": "#7c6af7"
      },
      "subtasks": [
        { "id": "clxabc123", "title": "Research competitors", "status": "COMPLETED" },
        { "id": "clxdef456", "title": "Write sections", "status": "ACTIVE" }
      ]
    }
  ],
  "meta": {
    "total": 42,
    "page": 1,
    "limit": 20,
    "totalPages": 3,
    "hasMore": true
  }
}
```

### Get Next Task

**GET** `/tasks/next`

Returns the next task to work on based on smart prioritization (overdue first,
then by priority, then by due date).

**Response:** `200 OK`
```json
{
  "id": "clx456def",
  "title": "Complete project proposal",
  "description": null,
  "dueDate": "2024-03-25T00:00:00.000Z",
  "priority": "HIGH",
  "status": "ACTIVE",
  "createdAt": "2024-03-20T10:00:00.000Z",
  "updatedAt": "2024-03-20T10:00:00.000Z",
  "completedAt": null,
  "focusSessionsCount": 0,
  "tags": [],
  "sortOrder": 0,
  "recurrence": null,
  "projectId": null,
  "parentId": null
}
```

### Create Task

**POST** `/tasks`

**Request Body:**
```json
{
  "title": "Write documentation",
  "description": "Document the new API features",
  "dueDate": "2024-03-30T00:00:00.000Z",
  "priority": "MEDIUM",
  "tags": ["docs", "api"],
  "projectId": "clx789ghi",
  "parentId": null,
  "recurrence": "NONE"
}
```

**Response:** `201 Created`
```json
{
  "id": "clx789ghi",
  "title": "Write documentation",
  "description": "Document the new API features",
  "dueDate": "2024-03-30T00:00:00.000Z",
  "priority": "MEDIUM",
  "status": "ACTIVE",
  "createdAt": "2024-03-20T11:00:00.000Z",
  "updatedAt": "2024-03-20T11:00:00.000Z",
  "completedAt": null,
  "focusSessionsCount": 0,
  "tags": ["docs", "api"],
  "sortOrder": 0,
  "recurrence": "NONE",
  "projectId": "clx789ghi",
  "parentId": null
}
```

### Update Task

**PATCH** `/tasks/:id`

**Request Body:**
```json
{
  "title": "Updated title",
  "priority": "HIGH",
  "dueDate": "2024-03-28T00:00:00.000Z",
  "description": "Updated description"
}
```

**Response:** `200 OK`

### Complete Task

**POST** `/tasks/:id/complete`

Marks task as completed with current timestamp.

**Response:** `200 OK`
```json
{
  "id": "clx456def",
  "title": "Complete project proposal",
  "status": "COMPLETED",
  "completedAt": "2024-03-20T15:30:00.000Z",
  "...": "full task object"
}
```

### Delete Task

**DELETE** `/tasks/:id`

Soft delete - task moves to DELETED status and won't appear in listings.

**Response:** `204 No Content`

### Restore Task

**POST** `/tasks/:id/restore`

Restore a soft-deleted task.

**Response:** `200 OK`

---

## Focus Session Endpoints

### Start Session

**POST** `/sessions`

**Request Body:**
```json
{
  "taskId": "clx456def",
  "id": "optional-client-uuid",
  "startedAt": "2024-03-20T14:00:00.000Z"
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
  "note": null,
  "task": {
    "id": "clx456def",
    "title": "Complete project proposal",
    "priority": "HIGH"
  }
}
```

Returns `409` if another session is already active for this user. The error includes the
open session so the client can resume/reuse it instead of starting a parallel timer:

```json
{
  "error": "An active session already exists",
  "details": {
    "code": "ACTIVE_SESSION_EXISTS",
    "session": {
      "id": "cls123abc",
      "taskId": "clx456def",
      "startedAt": "2024-03-20T14:00:00.000Z",
      "endedAt": null,
      "duration": 92,
      "completed": false,
      "pausedAt": null,
      "lastResumedAt": "2024-03-20T14:00:00.000Z",
      "accumulatedSeconds": 0,
      "note": null,
      "task": {
        "id": "clx456def",
        "title": "Complete project proposal",
        "priority": "HIGH"
      }
    }
  }
}
```

### Get Active Session

**GET** `/sessions/active`

**Response:** `200 OK`
```json
{
  "data": {
    "id": "cls123abc",
    "taskId": "clx456def",
    "startedAt": "2024-03-20T14:00:00.000Z",
    "endedAt": null,
    "duration": 0,
    "completed": false,
    "pausedAt": null,
    "lastResumedAt": "2024-03-20T14:00:00.000Z",
    "accumulatedSeconds": 300
  }
}
```

Returns `{ "data": null }` when there is no open session.

### Pause Session

**POST** `/sessions/:id/pause`

Accumulates focused seconds and stops counting time. Idempotent.

**Request Body:**
```json
{
  "pausedAt": "2024-03-20T14:05:00.000Z"
}
```

**Response:** `200 OK`

### Resume Session

**POST** `/sessions/:id/resume`

Resumes counting focused seconds. Idempotent.

**Request Body:**
```json
{
  "resumedAt": "2024-03-20T14:10:00.000Z"
}
```

**Response:** `200 OK`

### Complete Session

**POST** `/sessions/:id/complete`

**Request Body:**
```json
{
  "completed": true,
  "note": "Good focused session",
  "endedAt": "2024-03-20T14:25:00.000Z"
}
```

`completed: false` marks a stopped/interrupted session.
`duration` contains only actually focused seconds (pauses excluded).

**Response:** `200 OK`

### Update Session

**PATCH** `/sessions/:id`

Update session note.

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
  "dailyBreakdown": [
    { "date": "2024-03-14", "tasksCompleted": 3, "focusSessions": 5, "focusMinutes": 120, "streakCount": 12 }
  ],
  "thisWeek": { "tasksCompleted": 14, "focusSessions": 21, "focusMinutes": 525 },
  "previousWeek": { "tasksCompleted": 14, "focusSessions": 21, "focusMinutes": 525 }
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
  "dailyBreakdown": [],
  "totalFocusHours": 60,
  "averageTasksPerDay": 3,
  "averageFocusMinutesPerDay": 120
}
```

### Get Insights

**GET** `/stats/insights`

Advanced insights with focus breakdown by task, project, and productive hours.

**Response:** `200 OK`
```json
{
  "thisWeek": { "tasksCompleted": 10, "focusSessions": 15, "focusMinutes": 300 },
  "previousWeek": { "tasksCompleted": 8, "focusSessions": 12, "focusMinutes": 240 },
  "focusByTask": [
    { "id": "task123", "label": "Task Name", "color": "#7c6af7", "focusMinutes": 120, "focusSessions": 8 }
  ],
  "focusByProject": [
    { "id": "proj123", "label": "Project Name", "color": "#7c6af7", "focusMinutes": 200, "focusSessions": 12 }
  ],
  "productiveHours": [
    { "hour": 9, "focusMinutes": 45, "focusSessions": 3 },
    { "hour": 14, "focusMinutes": 30, "focusSessions": 2 }
  ]
}
```

### Export Sessions CSV

**GET** `/stats/export?from=2024-03-01&to=2024-03-31`

**Response:** `200 OK` (CSV text)
```csv
startedAt,endedAt,durationMinutes,completed,task,project,note
2024-03-20T14:00:00.000Z,2024-03-20T14:25:00.000Z,25,yes,Task Name,Project,
```

---

## User Endpoints

Note: The user model exists but this is a single-user app. Endpoints work but
the primary use case is local/personal use.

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
  "error": "This feature requires permission"
}
```

### 404 Not Found
```json
{
  "error": "Resource not found"
}
```

### 409 Conflict
```json
{
  "error": "Session already active"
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
    "totalPages": 5,
    "hasMore": true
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

### GET** `/health`

**Response:** `200 OK`
```json
{
  "status": "ok",
  "timestamp": "2024-03-20T14:30:00.000Z",
  "uptime": 3600
}
```

### GET** `/health/ready`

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

## Need help?

Open an issue on GitHub or consult the [Architecture Overview](./architecture.md).