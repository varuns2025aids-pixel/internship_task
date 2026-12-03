import { Router } from "express";
import { summarizeTask } from "../lib/ai.js";
import { asyncHandler } from "../middleware/errors.js";
import { createRateLimiter } from "../middleware/rateLimit.js";
import { validate } from "../middleware/validate.js";
import { taskSummarySchema } from "../schemas.js";

export function createAiRouter({ summaryGenerator = summarizeTask } = {}) {
  const router = Router();

  router.post(
    "/summarize",
    createRateLimiter(),
    validate(taskSummarySchema),
    asyncHandler(async (req, res) => {
      const summary = await summaryGenerator(req.body);
      res.json({ data: { summary } });
    })
  );

  return router;
}
