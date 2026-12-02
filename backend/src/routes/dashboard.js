import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { getUserDashboardSummary } from '../services/historyService.js';

const router = Router();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const summary = await getUserDashboardSummary(req.user.id);
    return res.json({
      user: req.user,
      stats: {
        totalCount: summary.totalCount,
        byAction: summary.byAction,
        byLanguage: summary.byLanguage,
      },
      recentItems: summary.recentItems,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
