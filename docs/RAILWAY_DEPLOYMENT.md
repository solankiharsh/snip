# Deploy Snip to Railway

This guide deploys **Snip** (Go URL shortener + Vite frontend) to Railway, similar to the ai-assessment deployment pattern. The app runs as one service; add a Redis plugin for the cache.

---

## 1. Create a Railway project and connect the repo

1. Go to [railway.app](https://railway.app) and create a **new project**.
2. **Add a service**: **Deploy from GitHub repo** → select your `snip` repo (e.g. `own_github/snip`).
3. Railway will use the **Dockerfile** at the repo root. No root directory change needed.

---

## 2. Add Redis

Snip requires Redis for short URL storage.

1. In the same project: **+ New** → **Database** → **Redis** (or **Add Redis**).
2. After it’s created, open the Redis service and copy the **connection URL** or **host:port** (e.g. `redis.railway.internal:6379` or from **Variables**).
3. In your **Snip service** → **Variables**, add:
   - `CACHE_ADDRESS` = Redis host:port (e.g. `redis.railway.internal:6379` or the host from the Redis service).
   - `CACHE_PASSWORD` = Redis password if the plugin sets one (often via `REDIS_PASSWORD` or similar; copy into `CACHE_PASSWORD`).

Config keys are overridden by env: `CACHE_ADDRESS` → `cache.address`, `CACHE_PASSWORD` → `cache.password`.

---

## 3. Environment variables

Set these in **Snip service** → **Variables**:

| Variable           | Required | Description |
|--------------------|----------|-------------|
| `BASE_URL`         | Yes      | Public URL of your app, e.g. `https://your-app.up.railway.app`. Must be HTTPS in production. |
| `CACHE_ADDRESS`    | Yes      | Redis host:port (from the Redis service). |
| `CACHE_PASSWORD`   | No       | Redis password if required. |
| `GOOGLE_API_KEY`   | No       | For Gemini “quirky descriptions” feature. |
| `ENVIRONMENT`      | No       | Set to `prod` or `production` to enforce HTTPS for `BASE_URL`. |

**Port:** Railway sets `PORT` at runtime. The container entrypoint sets `SERVER_ADDRESS=0.0.0.0:${PORT}` so the Go server binds correctly. No need to set `SERVER_ADDRESS` unless you want to override.

---

## 4. Deploy and open the app

1. Trigger a deploy (push to the linked branch or **Deploy** in the dashboard).
2. After the build finishes, open the **generated URL** (e.g. `https://your-app.up.railway.app`).
3. Set `BASE_URL` to that URL so short links are generated correctly.

---

## 5. Summary (like ai-assessment)

| Component   | Role |
|------------|------|
| **Dockerfile** | Multi-stage: build Go binary + Vite frontend, run single binary with entrypoint. |
| **docker-entrypoint.sh** | Sets `SERVER_ADDRESS` from `PORT` so Railway’s port is used. |
| **railway.json** | Builder: DOCKERFILE; healthcheck `/`; restart on failure. |
| **Redis** | Required; add via Railway Redis plugin and set `CACHE_ADDRESS` (and `CACHE_PASSWORD` if needed). |

You need: a Railway account, repo connected, Redis added and `CACHE_ADDRESS` (and optionally `CACHE_PASSWORD`) set, and `BASE_URL` set to your app’s public HTTPS URL.
