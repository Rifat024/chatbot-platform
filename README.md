# Chatbot Platform

A minimal multi-tenant **Chatbot Platform**: users sign up, create **projects (agents)**, give each agent a system prompt + reusable prompts, optionally upload reference files, and chat with an LLM in a streaming chat interface. Built for the Full Stack Founding Engineer technical assignment.

> **Stack:** NestJS 11 + Fastify + MongoDB (backend) · React 18 + Vite + TypeScript (frontend) · pluggable LLM provider — **Anthropic Claude** (default) or **OpenRouter**.

---

## Features → assignment requirements

| Requirement | Where it lives |
| --- | --- |
| Authentication (JWT) with registration + email/password login | `backend/src/modules/auth` — bcrypt hashing, JWT issue/verify (`middlewares.ts`, `commons/guards/auth.guard.ts`) |
| Create user accounts | `POST /auth/register` |
| Log in with email + password | `POST /auth/login` |
| Create a project/agent under a user | `backend/src/modules/projects` — owner-scoped CRUD |
| Store & associate prompts with a project/agent | `Project.systemPrompt` + `Project.prompts[]` (`models/project.model.ts`) |
| Chat interface talking to an LLM | `backend/src/modules/chat` + `external-api/llm.ts` (routes to `anthropic.client.ts` / `openrouter.client.ts`); React streaming chat UI in `frontend/src/pages/ProjectChat.tsx` |
| **Good-to-have:** upload files into a project | `backend/src/modules/files` — text/PDF extraction, injected into chat context |

Non-functional requirements are covered in [`ARCHITECTURE.md`](./ARCHITECTURE.md).

---

## Project structure

```
chatbot-platform/
├── backend/          NestJS + Fastify API
│   └── src/
│       ├── main.ts / bootstrap.ts     app entry + Fastify assembly
│       ├── models/                    Mongoose schemas (user, project, message, file)
│       ├── modules/                   auth · projects · chat · files
│       ├── external-api/              OpenRouter client (stream + non-stream)
│       └── commons/                   guards, decorators, http envelope, security
├── frontend/         React + Vite SPA (auth, dashboard, chat)
├── render.yaml       one-click backend deploy (Render + Docker)
├── ARCHITECTURE.md   design & non-functional notes
└── DEPLOYMENT.md     step-by-step public hosting guide
```

---

## Prerequisites

- **Node.js 18+** (tested on 22/25) and npm
- **MongoDB** — a local instance *or* a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster
- An **LLM API key** for real chat replies — either an **Anthropic** key (https://console.anthropic.com/settings/keys, default provider) or a free **OpenRouter** key (https://openrouter.ai/keys)

---

## Run locally

### 1. Backend

```bash
cd backend
cp .env.example .env        # then edit .env (see below)
npm install
npm run start:dev
```

Set these in `backend/.env` (Anthropic is the default provider):

```
PORT=4000
FRONTEND_URL=http://localhost:5173
MONGO_URI=mongodb://127.0.0.1:27017/chatbot_platform
SECRET_KEY_ACCESS_TOKEN=<any long random string>

# LLM provider — "anthropic" (default) or "openrouter"
LLM_PROVIDER=anthropic
ANTHROPIC_API_KEY=<your Anthropic key>
ANTHROPIC_MODEL=claude-sonnet-4-6

# ...or use OpenRouter instead:
# LLM_PROVIDER=openrouter
# OPENROUTER_API_KEY=<your OpenRouter key>
# OPENROUTER_MODEL=meta-llama/llama-3.3-70b-instruct:free
```

The API runs at `http://localhost:4000`. Interactive Swagger docs: `http://localhost:4000/swagger`. Health: `http://localhost:4000/health`.

### 2. Frontend

```bash
cd frontend
cp .env.example .env        # VITE_API_URL=http://localhost:4000
npm install
npm run dev
```

Open `http://localhost:5173`, register an account, create a project, and start chatting.

> No LLM key yet? Everything except the AI reply works; sending a message returns a clear "AI provider is not configured" message until you add a key.

---

## Environment variables

### Backend (`backend/.env`)

| Var | Description | Default |
| --- | --- | --- |
| `PORT` | API port | `4000` |
| `FRONTEND_URL` | Allowed CORS origin(s), comma-separated | `http://localhost:5173` |
| `MONGO_URI` | MongoDB connection string | local mongo |
| `SECRET_KEY_ACCESS_TOKEN` | JWT signing secret (use a long random value) | — |
| `ACCESS_TOKEN_TTL` | Token lifetime | `2d` |
| `LLM_PROVIDER` | `anthropic` or `openrouter` (auto-detected if unset) | auto |
| `ANTHROPIC_API_KEY` | Anthropic API key | — |
| `ANTHROPIC_MODEL` | Claude model id | `claude-sonnet-4-6` |
| `OPENROUTER_API_KEY` | OpenRouter API key | — |
| `OPENROUTER_MODEL` | OpenRouter model id | `meta-llama/llama-3.3-70b-instruct:free` |
| `MAX_UPLOAD_BYTES` | Max upload size | `10485760` (10 MB) |

### Frontend (`frontend/.env`)

| Var | Description | Default |
| --- | --- | --- |
| `VITE_API_URL` | Base URL of the backend API | `http://localhost:4000` |

---

## API summary

All responses use the envelope `{ "type": "SUCCESS" | "FAILED", "payload": ... }`. Protected routes require `Authorization: Bearer <token>`.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | — | Create account, returns token |
| `POST` | `/auth/login` | — | Log in, returns token |
| `GET` | `/auth/me` | ✓ | Current user |
| `GET` | `/projects` | ✓ | List your projects |
| `POST` | `/projects` | ✓ | Create a project/agent |
| `GET` | `/projects/:id` | ✓ | Get one project |
| `PATCH` | `/projects/:id` | ✓ | Update name/description/systemPrompt/prompts/model |
| `DELETE` | `/projects/:id` | ✓ | Delete project + its chats/files |
| `GET` | `/projects/:id/messages` | ✓ | Chat history |
| `POST` | `/projects/:id/chat` | ✓ | Send a message (non-streaming) |
| `POST` | `/projects/:id/chat/stream` | ✓ | Send a message (SSE streaming) |
| `POST` | `/projects/:id/files` | ✓ | Upload a file (multipart) |
| `GET` | `/projects/:id/files` | ✓ | List project files |
| `DELETE` | `/projects/:id/files/:fileId` | ✓ | Delete a file |

---

## Deployment

See [`DEPLOYMENT.md`](./DEPLOYMENT.md) for a step-by-step guide (MongoDB Atlas + Render backend + Vercel frontend). `render.yaml` provides a one-click backend blueprint.

## License

MIT
