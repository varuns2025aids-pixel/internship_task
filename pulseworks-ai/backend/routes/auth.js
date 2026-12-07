import { Router } from "express";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import { asyncHandler, AppError } from "../middleware/errors.js";
import { validate } from "../middleware/validate.js";
import { authLoginSchema, authRegisterSchema } from "../schemas.js";
import { clearSessionCookie, createAuthMiddleware, setSessionCookie } from "../middleware/auth.js";

function createAuthResponse(user) {
  return { data: user };
}

export function createAuthRouter({ jwtSecret, cookieSecure = false }) {
  const router = Router();
  const authenticate = createAuthMiddleware(jwtSecret);

  router.post(
    "/register",
    validate(authRegisterSchema),
    asyncHandler(async (req, res) => {
      const { name, email, password } = req.body;
      const passwordHash = await bcrypt.hash(password, 12);
      const user = await User.create({ name, email, passwordHash, role: "member" });
      setSessionCookie(res, user, jwtSecret, cookieSecure);
      res.status(201).json(createAuthResponse(user));
    })
  );

  router.post(
    "/login",
    validate(authLoginSchema),
    asyncHandler(async (req, res) => {
      const user = await User.findOne({ email: req.body.email }).select("+passwordHash");
      const passwordMatches =
        user?.passwordHash ? await bcrypt.compare(req.body.password, user.passwordHash) : false;
      if (!passwordMatches) throw new AppError("Invalid email or password", 401);
      setSessionCookie(res, user, jwtSecret, cookieSecure);
      res.json(createAuthResponse(user));
    })
  );

  router.post("/logout", (_req, res) => {
    clearSessionCookie(res, cookieSecure);
    res.status(204).end();
  });

  router.get(
    "/me",
    authenticate,
    (req, res) => res.json(createAuthResponse(req.user))
  );

  return router;
}
