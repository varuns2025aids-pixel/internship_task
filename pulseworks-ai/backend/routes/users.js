import { Router } from "express";
import User from "../models/User.js";
import { asyncHandler, AppError } from "../middleware/errors.js";
import { validate } from "../middleware/validate.js";
import { idParamSchema, userCreateSchema, userUpdateSchema } from "../schemas.js";

const router = Router();

router.get(
  "/",
  asyncHandler(async (_req, res) => {
    const users = await User.find().sort({ createdAt: -1 });
    res.json({ data: users });
  })
);

router.post(
  "/",
  validate(userCreateSchema),
  asyncHandler(async (req, res) => {
    const user = await User.create(req.body);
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
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) throw new AppError("User not found", 404);
    res.status(204).end();
  })
);

export default router;
