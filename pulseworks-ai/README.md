# PulseWorks AI (Day 1)

## Run
```
npm install
npm run dev:api
```
Set `MONGODB_URI` and `CORS_ORIGINS` in `.env`, then in a second terminal run:
```
npm run dev
```
Open the URL shown in the terminal (usually http://localhost:5173).

`.env` is pre-copied from `.env.example`. Edit `VITE_SYSTEM_BANNER_MESSAGE` / `VITE_SYSTEM_BANNER_LEVEL` and restart the dev server to change the banner.

The API listens on port `4000` by default. It provides task CRUD at `/api/tasks`,
user CRUD at `/api/users`, and a health check at `/api/health`. CORS allows only
the origins listed in `CORS_ORIGINS` (comma-separated).
