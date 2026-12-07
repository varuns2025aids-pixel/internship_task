# PulseWorks development workflow

- Run npm commands from the `pulseworks-ai` project directory.
- For local browser testing, use `localhost` consistently for both the frontend and API. Do not mix `127.0.0.1` with `localhost`: the session cookie is `SameSite=Lax` and may not be sent across those hosts.
- If Vite falls back to another port, add that exact frontend origin to `CORS_ORIGINS` and restart the API.
- Verify the API health endpoint, then test sign-in through the browser and confirm the session remains active on authenticated API requests.
- For realtime features, verify Socket.IO rejects clients without the session cookie and confirm authenticated clients receive workspace events from a second session.
- Keep API credentials in the ignored local `.env` only. Never copy, print, commit, or send credentials to external services; recommend rotating any credential shared in chat.
- After code changes, run the focused API tests and frontend build from the project directory.
