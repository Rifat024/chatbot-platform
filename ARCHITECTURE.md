# Architecture & Design

## 1. Overview

The Chatbot Platform is a small multi-tenant SaaS. A user authenticates, creates one or more **projects** (each project *is* an "agent": a name, a system prompt, a set of reusable prompts, an optional model, and optional uploaded files), and chats with the configured LLM. Conversations and files are scoped to the owning user and project.

```
┌──────────────┐        HTTPS / JSON         ┌─────────────────────────────┐        HTTPS        ┌──────────────┐
│  React SPA   │  ───────────────────────▶   │   NestJS + Fastify API      │  ──────────────▶    │ Anthropic /  │
│ (Vite)       │   Bearer JWT, SSE stream     │   auth · projects · chat ·  │   chat completions  │ OpenRouter   │
│              │  ◀───────────────────────    │   files                     │  ◀──────────────    │ (LLM)        │
└──────────────┘        {type,payload}        └──────────────┬──────────────┘                     └──────────────┘
                                                             │ Mongoose
                                                             ▼
                                                    ┌────────────────┐
                                                    │   MongoDB      │
                                                    │ users·projects·│
                                                    │ messages·files │
                                                    └────────────────┘
```

## 2. Components

### Backend (`backend/`)
NestJS 11 on the Fastify adapter. Two-file boot: `main.ts` loads env then dynamically imports `bootstrap.ts`, which assembles the Fastify app (helmet, rate-limit, CORS, compression, multipart, Swagger, a Mongo-operator sanitizer hook). Feature modules:

- **auth** — registration + login. Passwords hashed with `bcryptjs`; sessions are stateless JWTs signed with `jsonwebtoken`. `AuthGuard` verifies the `Bearer` token and populates `req.user`; `@CurrentUserId()` exposes the id to handlers.
- **projects** — owner-scoped CRUD. Every query is filtered by `userId`, so one user can never read or mutate another's projects.
- **chat** — builds the LLM context (system prompt + reusable prompts + uploaded-file text + recent history + the new message), calls the configured provider, and persists both the user and assistant messages. Offers both a non-streaming endpoint and an **SSE streaming** endpoint. A small provider layer (`external-api/llm.ts`) routes to **Anthropic** (`anthropic.client.ts`, via the official SDK) or **OpenRouter** (`openrouter.client.ts`) based on `LLM_PROVIDER`, so adding a provider is a single new file behind the same interface.
- **files** — accepts a multipart upload, extracts text (plain text and PDF), and stores it so it can be injected into future chats.

A single response envelope `{ type, payload }` is produced by `commons/http-helpers/api-response.ts` (`ok()` / `fail()` / `sendApiResponse()`); failures carry a stable `UPPER_SNAKE` code the frontend maps to friendly copy.

### Frontend (`frontend/`)
React 18 + Vite + TypeScript SPA. A typed axios wrapper (`api/client.ts`) attaches the JWT, normalizes every response into the envelope, and streams chat replies with `fetch` + a `ReadableStream` reader (EventSource can't send auth headers or POST bodies). `AuthContext` holds the session; React Router guards separate public (login/register) from protected (dashboard/chat) routes.

### Data model
```
User    { email (unique), passwordHash, name }
Project { userId → User, name, description, systemPrompt, prompts[], model }
Message { projectId → Project, userId → User, role, content, createdAt }
File    { projectId → Project, userId → User, filename, mimeType, size, extractedText }
```
Ids from clients/JWTs are strings; in ownership filters they are wrapped with `new Types.ObjectId(id)` after an `isValid` guard.

## 3. Request flow — a chat message

1. Frontend `POST /projects/:id/chat/stream` with the message and Bearer token.
2. `AuthGuard` verifies the JWT → `req.user.sub`.
3. `ChatService` loads the project **scoped to the user** (404 if not owned), assembles the context (system prompt + prompts + up to 8 KB of file text + last 20 turns + new message), and persists the user message.
4. The provider client streams tokens back; each delta is forwarded to the browser as an SSE `token` frame and appended live in the UI. (Because SSE hijacks the raw socket and bypasses Fastify's CORS hook, the stream handler re-adds the CORS headers itself.)
5. On completion the full assistant reply is persisted and a `done` frame is sent.

## 4. Non-functional requirements

- **Scalability** — the API is stateless (JWT auth, no server sessions), so it scales horizontally behind a load balancer; state lives in MongoDB, which scales independently. Chat history is capped per request (last 20 turns) to bound token cost and latency.
- **Security** — bcrypt-hashed passwords; short-lived signed JWTs; every project/message/file query is owner-scoped; `helmet` security headers; per-IP rate limiting; a Fastify `preValidation` hook strips Mongo operators (`$`, `.`) to prevent NoSQL operator injection; secrets come from env and are never committed (`.env` is git-ignored); CORS restricted to configured origins.
- **Extensibility** — clean module boundaries (auth / projects / chat / files) and a single LLM client abstraction mean new providers, analytics, or integrations slot in without touching the rest. The `{type,payload}` envelope keeps the client contract stable as endpoints grow.
- **Performance** — token **streaming** gives immediate first-token feedback; responses are gzip-compressed (SSE excluded); indexed foreign keys (`userId`, `projectId`) keep lookups fast; history is bounded.
- **Reliability** — every controller wraps its handler in try/catch and always returns the envelope (never a raw 500); upstream LLM failures degrade to a clear `LLM_UPSTREAM_ERROR` rather than a crash; a missing LLM key surfaces as `LLM_NOT_CONFIGURED` instead of an exception; `/health` supports uptime checks.

## 5. Trade-offs & future work

- **File context** uses inline text injection (a lightweight equivalent of a Files/RAG API) rather than embeddings + vector search — simple and provider-agnostic, but bounded in size. A vector store (pgvector / Mongo Atlas Vector Search) is the natural next step.
- **Auth** is a single access token for simplicity; refresh tokens / rotation would be added for production.
- **File storage** persists only extracted text in Mongo; raw blobs would move to S3-compatible object storage at scale.
- **Rate limiting / history** are in-memory and per-instance; a shared Redis store would make them cluster-wide.
