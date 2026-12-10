import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { AppError, asyncHandler } from "./errors.js";

const sessionCookieName = "pulseworks_session";

export function readSessionCookie(req) {
  const cookieHeader = req.headers.cookie || "";
  const sessionCookie = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${sessionCookieName}=`));
  return sessionCookie ? sessionCookie.slice(sessionCookieName.length + 1) : null;
}

export async function authenticateSessionToken(token, jwtSecret) {
  if (!token) throw new AppError("Authentication required", 401);
  if (!jwtSecret) throw new AppError("Authentication is not configured", 503);

  let payload;
  try {
    payload = jwt.verify(token, jwtSecret, {
      algorithms: ["HS256"],
      issuer: "pulseworks",
    });
  } catch {
    throw new AppError("Invalid or expired session", 401);
  }

  const user = await User.findById(payload.sub).select("name email role");
  if (!user) throw new AppError("Invalid or expired session", 401);
  return user;
}

export function createAuthMiddleware(jwtSecret) {
  return asyncHandler(async (req, _res, next) => {
    req.user = await authenticateSessionToken(readSessionCookie(req), jwtSecret);
    next();
  });
}

export function requireRole(role) {
  return (req, _res, next) => {
    if (req.user?.role !== role) return next(new AppError("Forbidden", 403));
    next();
  };
}

export function setSessionCookie(res, user, jwtSecret, secure) {
  const token = jwt.sign({}, jwtSecret, {
    algorithm: "HS256",
    subject: user.id,
    issuer: "pulseworks",
    expiresIn: "1d",
  });

  res.cookie(sessionCookieName, token, {
    httpOnly: true,
    secure,
    sameSite: secure ? "none" : "lax",
    path: "/api",
    maxAge: 24 * 60 * 60 * 1000,
  });
}

export function clearSessionCookie(res, secure) {
  res.clearCookie(sessionCookieName, {
    httpOnly: true,
    secure,
    sameSite: secure ? "none" : "lax",
    path: "/api",
  });
}
