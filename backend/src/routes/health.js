import { Router } from 'express';
import { env } from '../config/env.js';
import { checkDatabaseHealth } from '../config/db.js';
import { checkDockerHealth } from '../services/sandboxRunner.js';

const router = Router();

router.get('/', async (_req, res) => {
  const [databaseConnected, sandboxReady] = await Promise.all([
    checkDatabaseHealth(),
    checkDockerHealth(),
  ]);

  res.json({
    status: 'ok',
    service: 'codefix-ai-backend',
    environment: env.nodeEnv,
    geminiConfigured: env.geminiConfigured,
    databaseConnected,
    authConfigured: env.jwt.configured,
    sandboxReady,
    supportedLanguages: ['python', 'java', 'c', 'cpp', 'javascript'],
    timestamp: new Date().toISOString(),
  });
});

export default router;
