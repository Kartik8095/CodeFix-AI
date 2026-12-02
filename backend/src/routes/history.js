import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  deleteUserHistoryEntry,
  getUserHistoryEntry,
  listUserHistory,
} from '../services/historyService.js';

const router = Router();

const ALLOWED_ACTIONS = new Set(['debug', 'explain', 'optimize']);
const ALLOWED_LANGUAGES = new Set(['python', 'java', 'c', 'cpp', 'javascript']);

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const { actionType, language, limit } = req.query;

    if (actionType && !ALLOWED_ACTIONS.has(String(actionType))) {
      return res.status(400).json({
        error: 'ValidationError',
        message: 'Invalid actionType filter. Allowed values: debug, explain, optimize.',
      });
    }

    if (language && !ALLOWED_LANGUAGES.has(String(language))) {
      return res.status(400).json({
        error: 'ValidationError',
        message: 'Invalid language filter.',
      });
    }

    const items = await listUserHistory(req.user.id, {
      actionType: actionType ? String(actionType) : undefined,
      language: language ? String(language) : undefined,
      limit,
    });

    return res.json({ items });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const entryId = Number(req.params.id);
    if (!Number.isInteger(entryId) || entryId <= 0) {
      return res.status(400).json({
        error: 'ValidationError',
        message: 'Invalid history entry ID.',
      });
    }

    const item = await getUserHistoryEntry(entryId, req.user.id);
    return res.json({ item });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const entryId = Number(req.params.id);
    if (!Number.isInteger(entryId) || entryId <= 0) {
      return res.status(400).json({
        error: 'ValidationError',
        message: 'Invalid history entry ID.',
      });
    }

    const deleted = await deleteUserHistoryEntry(entryId, req.user.id);
    return res.json(deleted);
  } catch (err) {
    return next(err);
  }
});

export default router;
