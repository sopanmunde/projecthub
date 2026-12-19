# How Prakalp Works

Prakalp (`projecthub`) is a full-stack academic project management platform with role-based access control (RBAC). Two apps live in one repo, plus PostgreSQL.

```
projecthub/
├── backend/    FastAPI + SQLAlchemy + Alembic (Python, uv)
├── frontend/   Next.js 16 App Router + shadcn/ui + Genkit (bun)
├── docker-compose.yml   PostgreSQL
└── start.ps1 / start.bat  one-command launcher (Windows)
```

## Backend (`backend/app/`)

| File / folder | Purpose |
|---|---|
| `main.py` | FastAPI entrypoint: CORS, `/health`, mounts routers under `/api/v1` |
| `rbac.py` | The source of truth: 6 roles, ~40 permissions, and the role→permission matrix |
| `models.py`, `schemas.py`, `workspace_schemas.py` | SQLAlchemy models and Pydantic request/response contracts |
| `security.py`, `deps.py` | Password/JWT handling and FastAPI dependencies (current user, permission checks) |
| `routers/` | `auth`, `admin`, `groups`, `projects`, `dashboard`, `workspace` |
| `seed.py` | Demo accounts for local dev |
| `alembic/versions/` | 3 migrations: initial schema → RBAC constraints → college services |
| `tests/` | pytest suites for auth/RBAC, groups/projects, guide allocation, workspace services, admin phase 1 |

The actual role set is bigger than the README's table: **ADMIN, PRINCIPAL, HOD, COORDINATOR, FACULTY, STUDENT** (`ADMIN` and `PRINCIPAL` have global scope). Permissions are fine-grained, e.g. `projects.review`, `marks.lock`, `guides.assign`, `audit.read`.

## Frontend (`frontend/`)

- **Auth bridge**: `auth.ts` uses NextAuth v5 with a Credentials provider that calls FastAPI's `/api/v1/auth/login`. The FastAPI JWT, roles, department, and group are stored in the NextAuth JWT session.
- **Route protection**: `middleware.ts` + `lib/rbac.ts` + `lib/role-menus.ts` gate routes and build the sidebar per role (`app-sidebar.tsx`, `components/layout/dashboard-shell/`).
- **Pages** (`app/`): marketing/auth under `(root)`, and role dashboards under `(dash)/dashboard/{admin,principal,hod,coordinator,mentor,student}` plus the student project form `appform` and `settings`.
- **API proxy**: `app/api/backend/[...path]/route.ts` forwards requests to FastAPI, and `lib/backend-client.ts` wraps it.
- **UI**: a large shadcn/ui component library under `components/ui/`, shared dashboard pieces under `components/dashboard/shared/`, and feature panels under `components/dashboard/services/`.
- **AI**: `ai/flows/plagiarism-check-and-abstract-improver.ts` (Genkit + Gemini) powers the abstract originality check used in the project form.
- `DESIGN.md` is design-system guidance (tokens, accessibility rules, component-state requirements) for the UI.

## How a request flows

1. User signs in on the Next.js app → NextAuth posts credentials to FastAPI `/api/v1/auth/login`.
2. FastAPI validates and returns an access token + user roles; NextAuth stores them in a JWT session.
3. Dashboard pages call the backend through `/api/backend/...`, attaching the token.
4. FastAPI dependencies check the RBAC matrix before every endpoint runs.
5. Students run the AI abstract/plagiarism flow from the project form; mentors and above review the results and move proposals through approval states.

## Running it

- One command (Windows): `start.ps1` → starts Docker PostgreSQL, runs Alembic migrations, launches FastAPI on `:8000` and Next.js on `:3000`.
- Manual: `docker compose up -d postgres`, then `uv sync --directory backend` + `alembic upgrade head` + `uvicorn app.main:app --reload`, and `bun install && bun run dev` in `frontend/`.
- Seeded logins (password `Password123!`): `admin@`, `principal@`, `mentor@`, `student@prakalp.edu`.
