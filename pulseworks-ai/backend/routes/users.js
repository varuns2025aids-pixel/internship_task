import { Router } from "express";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import { asyncHandler, AppError } from "../middleware/errors.js";
import { validate } from "../middleware/validate.js";
import {
  adminUserCreateSchema,
  idParamSchema,
  userUpdateSchema,
} from "../schemas.js";

const router = Router();

async function ensureAdminWillRemain(userId) {
  const user = await User.findById(userId);
  if (!user) throw new AppError("User not found", 404);
  if (user.role === "admin" && (await User.countDocuments({ role: "admin" })) <= 1) {
    throw new AppError("Cannot remove or demote the last admin", 409);
  }
}

router.get(
  "/",
  asyncHandler(async (_req, res) => {
    const users = await User.find().sort({ createdAt: -1 });
    res.json({ data: users });
  })
);

router.post(
  "/",
  validate(adminUserCreateSchema),
  asyncHandler(async (req, res) => {
    const { password, ...userData } = req.body;
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({ ...userData, passwordHash });
    res.status(201).json({ data: user });
  })
);

router.get(
  "/:id",
  validate(idParamSchema, "params"),
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) throw new AppError("User not found", 404);
    res.json({ data: user });
  })
);

router.patch(
  "/:id",
  validate(idParamSchema, "params"),
  validate(userUpdateSchema),
  asyncHandler(async (req, res) => {
    if (req.body.role === "member") {
      await ensureAdminWillRemain(req.params.id);
    }
    const user = await User.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!user) throw new AppError("User not found", 404);
    res.json({ data: user });
  })
);

router.delete(
  "/:id",
  validate(idParamSchema, "params"),
  asyncHandler(async (req, res) => {
    await ensureAdminWillRemain(req.params.id);
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) throw new AppError("User not found", 404);
    res.status(204).end();
  })
);

export default router;
