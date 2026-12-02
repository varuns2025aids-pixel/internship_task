# PulseWorks AI (Day 1)

## Run
```
npm install
npm run dev:api
```
Set `MONGODB_URI` (or `MONGO_URI`) and `CORS_ORIGINS` in `.env`, then in a
second terminal run:
```
npm run dev
```
Open the URL shown in the terminal (usually http://localhost:5173).

`.env` is pre-copied from `.env.example`. Edit `VITE_SYSTEM_BANNER_MESSAGE` / `VITE_SYSTEM_BANNER_LEVEL` and restart the dev server to change the banner.

The API listens on port `4000` by default. It provides task CRUD at `/api/tasks`,
user CRUD at `/api/users`, and a health check at `/api/health`. CORS allows only
the origins listed in `CORS_ORIGINS` (comma-separated).

Tasks may include one JPEG, PNG, GIF, or WebP image attachment up to 5 MB.
The API uploads images to Cloudinary and stores the resulting HTTPS URL with the
task in MongoDB. To enable image uploads, configure
`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` only
in the backend `.env`; never expose the API secret through frontend environment
variables.
