import { AppError } from "./errors.js";

export function createRateLimiter({ limit = 5, windowMs = 60_000 } = {}) {
  const requests = new Map();

  return (req, _res, next) => {
    const key = String(req.user?._id || req.ip);
    const now = Date.now();
    const current = requests.get(key);
    const bucket = current && current.resetAt > now
      ? current
      : { count: 0, resetAt: now + windowMs };

    if (bucket.count >= limit) {
      return next(new AppError("Too many AI summary requests. Try again shortly.", 429));
    }

    bucket.count += 1;
    requests.set(key, bucket);
    return next();
  };
}
