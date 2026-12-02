import { Router } from 'express';
import { env } from '../config/env.js';
import { optionalAuth } from '../middleware/auth.js';
import { createUserOrIpRateLimiter } from '../middleware/rateLimit.js';
import { validateCodeInput } from '../middleware/validateCodeInput.js';
import { saveHistoryEntry } from '../services/historyService.js';

const aiRateLimiter = createUserOrIpRateLimiter({
  windowMs: env.rateLimit.aiWindowMs,
  maxRequests: env.rateLimit.aiMax,
  limitMessage: 'AI analysis rate limit exceeded.',
});

export function createCodeAnalysisRouter(analyzeFn, actionType = null) {
  const router = Router();

  router.post(
    '/',
    optionalAuth,
    aiRateLimiter,
    validateCodeInput,
    async (req, res, next) => {
    try {
      const result = await analyzeFn(req.validatedInput);

      let historyEntryId = null;
      if (req.user && actionType) {
        historyEntryId = await saveHistoryEntry({
          userId: req.user.id,
          actionType,
          language: req.validatedInput.language,
          originalCode: req.validatedInput.code,
          errorMessage: req.validatedInput.errorMessage,
          result,
        });
      }

      return res.json({
        ...result,
        savedToHistory: Boolean(historyEntryId),
        historyEntryId,
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
