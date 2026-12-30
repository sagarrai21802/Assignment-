# Task Board — Full Stack Developer Assignment

A clean, minimal full-stack Task Board application built with **Next.js (App Router)**, **TypeScript**, **Prisma ORM**, **PostgreSQL (Supabase)**, and **Tailwind CSS**.

## Features

- **Authentication (single role: `USER`)**
  - User signup and login with secure password hashing (`bcryptjs`, 12 salt rounds)
  - Signed JWT sessions stored in `HttpOnly`, `SameSite=Lax` cookies (`jose`)
  - Protected routes (`middleware.ts` + server-side session checks)
- **Task Management**
  - Create tasks with a title and status (`Todo`, `In Progress`, `Done`)
  - View only the tasks belonging to the logged-in user
  - Update task status inline with optimistic UI updates and rollback on error
- **Responsive UI**
  - Single-page Task Board after login
  - Summary counts by status, loading skeleton, empty state, and error handling

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 15 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS v4 |
| Database | PostgreSQL (Supabase) |
| ORM | Prisma 6 |
| Auth | `bcryptjs` + `jose` (JWT in `HttpOnly` cookie) |
| Validation | Zod |

## Authentication Flow

1. **Signup (`POST /api/auth/signup`)**
   - Validates `name`, `email`, and `password` (min 8 chars) with Zod.
   - Checks for an existing account (`409 Conflict` if duplicate email).
   - Hashes the password with `bcryptjs` (12 salt rounds) and stores the user in `users`.
   - Signs an HS256 JWT containing `{ sub, name, email, role }` and sets it as an `HttpOnly`, `SameSite=Lax` cookie (`taskboard_session`, `Secure` in production, 7-day expiry).
2. **Login (`POST /api/auth/login`)**
   - Validates `email` and `password`.
   - Compares the plaintext password against `password_hash` using `bcrypt.compare`.
   - Issues the signed session cookie on success (`401 Unauthorized` otherwise).
3. **Authorization**
   - `src/middleware.ts` redirects unauthenticated requests to `/` → `/login` and authenticated requests on `/login` or `/signup` → `/`.
   - Every task API route (`/api/tasks`, `/api/tasks/[id]`) re-verifies the session cookie server-side and scopes queries/updates to `user.id`.
4. **Logout (`POST /api/auth/logout`)**
   - Clears the `taskboard_session` cookie.

## Database Schema

A one-to-many relationship connects `users` to `tasks`. Row Level Security (RLS) is enabled on both tables in Supabase so direct public PostgREST access is blocked while the server communicates via Prisma.

```mermaid
erDiagram
    USERS ||--o{ TASKS : owns
    USERS {
        string id PK
        string name
        string email UK
        string password_hash
        string role
        timestamp created_at
        timestamp updated_at
    }
    TASKS {
        string id PK
        string title
        TaskStatus status
        string user_id FK
        timestamp created_at
        timestamp updated_at
    }
```

- **`TaskStatus` enum**: `TODO` | `IN_PROGRESS` | `DONE`
- **`users.email`**: Unique index for account lookup.
- **`tasks.user_id`**: Foreign key referencing `users.id` (`ON DELETE CASCADE`), indexed for fast per-user queries.

See [`prisma/schema.prisma`](./prisma/schema.prisma) for the exact Prisma definition.

## API Routes

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/signup` | Public | Register a new user and start a session |
| `POST` | `/api/auth/login` | Public | Authenticate user and start a session |
| `POST` | `/api/auth/logout` | Public | Clear session cookie |
| `GET` | `/api/auth/me` | Required | Return the current logged-in user |
| `GET` | `/api/tasks` | Required | List all tasks owned by the current user |
| `POST` | `/api/tasks` | Required | Create a task (`title`, optional `status`) |
| `PATCH` | `/api/tasks/[id]` | Required | Update status of a task owned by the current user |

## Running Locally

### 1. Clone and install dependencies

```bash
git clone https://github.com/sagarrai21802/Assignment-.git
cd Assignment-
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env` and fill in your PostgreSQL connection strings and JWT secret:

```bash
cp .env.example .env
```

```env
DATABASE_URL="postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres?pgbouncer=true"
DIRECT_URL="postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres"
JWT_SECRET="your-random-secret-at-least-16-chars"
```

### 3. Generate Prisma client and push schema

```bash
npx prisma generate
npx prisma db push
```

### 4. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Live URL

- **Repository:** https://github.com/sagarrai21802/Assignment-
- **Live Deployment:** *Pending `DATABASE_URL` environment variable configuration on Vercel*
