# PulseWorks AI (Day 1)

## Run
```
npm install
```
Set `MONGODB_URI` (or `MONGO_URI`), `JWT_SECRET` (at least 32 characters), and
`CORS_ORIGINS` in `.env`. Create the initial admin interactively, then start
the API:
```
npm run create-admin
npm run dev:api
```
In a second terminal run:
```
npm run dev
```
Open the URL shown in the terminal (usually http://localhost:5173).

`.env` is pre-copied from `.env.example`. Edit `VITE_SYSTEM_BANNER_MESSAGE` / `VITE_SYSTEM_BANNER_LEVEL` and restart the dev server to change the banner.

AI task summaries are generated through the authenticated backend route
`POST /api/ai/summarize`, limited to five requests per user per minute. Configure
`OPENAI_API_KEY` only in the backend `.env`; `OPENAI_BASE_URL` and
`OPENAI_MODEL` can be set for an OpenAI-compatible provider. The default uses
OpenRouter's API and `nvidia/nemotron-3-ultra-550b-a55b:free`. The browser never
receives the API key.

The API listens on port `4000` by default. It provides task CRUD at `/api/tasks`,
user CRUD at `/api/users`, authenticated workspace activity and notifications
at `/api/activity` and `/api/notifications`, and persisted shared chat at
`/api/chat/messages`. Authenticated Socket.IO clients receive live activity,
chat (`chat:message`), and personal notification (`notification:new`) events;
workspace changes are sent as `activity:new`. CORS and WebSocket handshakes
allow only the origins listed in `CORS_ORIGINS` (comma-separated).

Tasks may include one JPEG, PNG, GIF, or WebP image attachment up to 5 MB.
The API uploads images to Cloudinary and stores the resulting HTTPS URL with the
task in MongoDB. To enable image uploads, configure
`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` only
in the backend `.env`; never expose the API secret through frontend environment
variables.

## Authentication and access

Users can register as members and sign in at the application. Passwords are
hashed with bcrypt; the API issues a one-day JWT in an HttpOnly, SameSite=Lax
cookie and reloads the account role for each authenticated request. Set a
strong, private `JWT_SECRET` (at least 32 characters). Keep the API and frontend
on the same site so the browser can send the cookie.

Public registration always creates a member. The one-time `npm run create-admin`
command prompts for an email, confirms it, and promotes an existing account or
creates the initial admin. Passwords are entered without being echoed and
hashed before storage. The command refuses to run once an admin exists. Admins
can manage users through `/api/users` (including role changes); members can only
access and manage their own tasks.
