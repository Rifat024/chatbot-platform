# Deployment Guide

This app deploys as three pieces: **MongoDB Atlas** (database), **Render** (backend API, via the included Docker blueprint), and **Vercel** (frontend SPA). All three have free tiers. Total time ≈ 15 minutes.

> These steps require your own accounts, so run them yourself. Nothing here needs a credit card on the free tiers.

---

## 1. Database — MongoDB Atlas

1. Create a free cluster at https://www.mongodb.com/atlas (M0 free tier).
2. **Database Access** → add a database user (username + password).
3. **Network Access** → allow `0.0.0.0/0` (or Render's egress IPs).
4. **Connect → Drivers** → copy the connection string, e.g.
   `mongodb+srv://<user>:<pass>@cluster0.xxxx.mongodb.net/chatbot_platform?retryWrites=true&w=majority`
   (add `/chatbot_platform` as the database name before the `?`).

---

## 2. Backend — Render (Docker)

The repo ships a `render.yaml` blueprint.

1. Push this repo to GitHub (already done if you're reading this there).
2. Go to https://dashboard.render.com → **New → Blueprint** → connect the repo. Render reads `render.yaml` and creates the `chatbot-platform-api` web service.
3. Set the env vars marked `sync: false` in the dashboard:
   - `MONGO_URI` → the Atlas string from step 1
   - LLM provider — the blueprint defaults to `LLM_PROVIDER=anthropic`; set `ANTHROPIC_API_KEY` from https://console.anthropic.com/settings/keys. (To use OpenRouter instead, set `LLM_PROVIDER=openrouter` and `OPENROUTER_API_KEY` from https://openrouter.ai/keys.)
   - `FRONTEND_URL` → leave blank for now; fill after step 3 with the Vercel URL
   - (`SECRET_KEY_ACCESS_TOKEN` is auto-generated; `OPENROUTER_MODEL` defaults to the free model.)
4. Deploy. When live you'll get a URL like `https://chatbot-platform-api.onrender.com`. Check `/health`.

> **Alternative (Railway/Fly/any Docker host):** the `backend/Dockerfile` is standard — build context `./backend`, exposed port `4000`. Provide the same env vars.

> Note: Render's free instances sleep when idle; the first request after a while takes ~30 s to wake.

---

## 3. Frontend — Vercel

1. Go to https://vercel.com → **Add New → Project** → import the repo.
2. Set **Root Directory** to `frontend`. Framework preset: **Vite** (build `npm run build`, output `dist`). `frontend/vercel.json` handles SPA routing.
3. Add env var `VITE_API_URL` = your Render backend URL (e.g. `https://chatbot-platform-api.onrender.com`).
4. Deploy → you get a URL like `https://chatbot-platform.vercel.app`.

---

## 4. Wire CORS

Back in Render, set `FRONTEND_URL` to the exact Vercel origin (e.g. `https://chatbot-platform.vercel.app`) and redeploy the backend. This whitelists the frontend for CORS.

---

## 5. Smoke test the live demo

1. Open the Vercel URL → **Register** an account.
2. Create a project, set a system prompt, **Send** a message → confirm a streamed reply.
3. Upload a `.txt`/`.pdf`, ask a question about it → confirm the answer uses the file.
4. Reload → confirm chat history persists.

You're live. Put the Vercel URL in your submission as the "publicly hosted working demo".
