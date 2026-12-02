import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import healthRouter from './routes/health.js';
import authRouter from './routes/auth.js';
import dashboardRouter from './routes/dashboard.js';
import historyRouter from './routes/history.js';
import debugRouter from './routes/debug.js';
import explainRouter from './routes/explain.js';
import optimizeRouter from './routes/optimize.js';
import qualityRouter from './routes/quality.js';
import executeRouter from './routes/execute.js';

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.clientOrigin,
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
  })
);
app.use(express.json({ limit: '1mb' }));

app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/history', historyRouter);
app.use('/api/debug', debugRouter);
app.use('/api/explain', explainRouter);
app.use('/api/optimize', optimizeRouter);
app.use('/api/quality', qualityRouter);
app.use('/api/execute', executeRouter);

app.use((_req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: 'The requested API endpoint does not exist.',
  });
});

app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  if (status >= 500) {
    console.error('[ServerError]', err);
  }

  const isProdServerError = status >= 500 && env.nodeEnv === 'production';
  res.status(status).json({
    error: isProdServerError ? 'InternalServerError' : err.name || 'InternalServerError',
    message: isProdServerError
      ? 'An unexpected server error occurred.'
      : err.message || 'An unexpected server error occurred.',
  });
});

export default app;
