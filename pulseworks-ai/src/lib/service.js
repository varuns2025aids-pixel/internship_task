const configuredApiUrl = import.meta.env.VITE_API_URL;

// Keep the deployed API as the production fallback. Local development can
// override this with VITE_API_URL=http://localhost:4000/api.
export const API_URL = (configuredApiUrl || "https://internship-2026-1.onrender.com/api").replace(/\/+$/, "");
export const BACKEND_URL = API_URL.replace(/\/api\/?$/, "");
