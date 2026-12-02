import { Router } from 'express';
import { env } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { createPerUserRateLimiter } from '../middleware/rateLimit.js';
import {
  createExecutionRecord,
  getUserExecutionRun,
  releaseExecutionSlot,
  runInDockerSandbox,
  stopExecutionRun,
  tryAcquireExecutionSlot,
} from '../services/sandboxRunner.js';

const router = Router();

const SUPPORTED_LANGUAGES = new Set([
  'python',
  'java',
  'c',
  'cpp',
  'javascript',
]);
const ALLOWED_SOURCE_TYPES = new Set(['original', 'corrected']);

const executeRateLimiter = createPerUserRateLimiter({
  windowMs: env.sandbox.rateLimitWindowMs,
  maxRequests: env.sandbox.rateLimitMax,
});

router.use(requireAuth);

router.post('/', executeRateLimiter, async (req, res, next) => {
  try {
    const {
      code,
      language,
      stdin = '',
      sourceType = 'original',
      async: runAsync = false,
    } = req.body ?? {};

    if (typeof language !== 'string' || !SUPPORTED_LANGUAGES.has(language)) {
      return res.status(400).json({
        error: 'ValidationError',
        message:
          'Unsupported or missing programming language. Allowed values: python, java, c, cpp, javascript.',
      });
    }

    if (typeof code !== 'string' || !code.trim()) {
      return res.status(400).json({
        error: 'ValidationError',
        message: 'Source code is required and cannot be empty.',
      });
    }

    if (Buffer.byteLength(code, 'utf8') > env.sandbox.maxCodeBytes) {
      return res.status(400).json({
        error: 'ValidationError',
        message: 'Source code exceeds the 50 KB execution limit.',
      });
    }

    if (typeof stdin !== 'string') {
      return res.status(400).json({
        error: 'ValidationError',
        message: 'Standard input must be a string.',
      });
    }

    if (Buffer.byteLength(stdin, 'utf8') > env.sandbox.maxStdinBytes) {
      return res.status(400).json({
        error: 'ValidationError',
        message: 'Standard input exceeds the 10 KB limit.',
      });
    }

    const safeSourceType = ALLOWED_SOURCE_TYPES.has(sourceType)
      ? sourceType
      : 'original';

    if (!tryAcquireExecutionSlot()) {
      return res.status(503).json({
        error: 'ServiceUnavailableError',
        message: 'Execution sandbox is currently at capacity. Please retry shortly.',
      });
    }

    let executionId;
    try {
      executionId = await createExecutionRecord({
        userId: req.user.id,
        language,
        sourceType: safeSourceType,
        code,
        stdin,
      });
    } catch (dbErr) {
      releaseExecutionSlot();
      throw dbErr;
    }

    if (runAsync) {
      runInDockerSandbox({
        executionId,
        userId: req.user.id,
        language,
        sourceType: safeSourceType,
        code,
        stdin,
        slotReserved: true,
      }).catch(() => {});

      return res.status(202).json({
        executionId,
        language,
        sourceType: safeSourceType,
        status: 'running',
      });
    }

    const result = await runInDockerSandbox({
      executionId,
      userId: req.user.id,
      language,
      sourceType: safeSourceType,
      code,
      stdin,
      slotReserved: true,
    });

    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const executionId = Number(req.params.id);
    if (!Number.isInteger(executionId) || executionId <= 0) {
      return res.status(400).json({
        error: 'ValidationError',
        message: 'Invalid execution ID.',
      });
    }

    const record = await getUserExecutionRun(executionId, req.user.id);
    return res.json(record);
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/stop', async (req, res, next) => {
  try {
    const executionId = Number(req.params.id);
    if (!Number.isInteger(executionId) || executionId <= 0) {
      return res.status(400).json({
        error: 'ValidationError',
        message: 'Invalid execution ID.',
      });
    }

    const stopped = await stopExecutionRun(executionId, req.user.id);
    return res.json(stopped);
  } catch (err) {
    return next(err);
  }
});

export default router;
