import fs from 'node:fs';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
dotenv.config();

const rawKey = process.env.GEMINI_API_KEY?.trim() ?? '';
const PLACEHOLDER_KEYS = new Set(['your_gemini_api_key_here', 'YOUR_KEY_HERE']);
const currentDir = path.dirname(fileURLToPath(import.meta.url));
const tidbCaPath = path.resolve(currentDir, '../../certs/tidb-ca.pem');

const dbSsl = process.env.DB_SSL === 'true'
  ? {
      ca: fs.readFileSync(tidbCaPath, 'utf8'),
      rejectUnauthorized: true,
    }
  : undefined;
const rawJwtSecret = process.env.JWT_SECRET?.trim() ?? '';
const PLACEHOLDER_SECRETS = new Set([
  'replace_with_a_long_random_secret',
  'your_jwt_secret_here',
]);

function resolveDockerBinary() {
  const configured = process.env.DOCKER_BIN?.trim();
  if (configured) return configured;

  const candidates = [
    process.env.LOCALAPPDATA
      ? `${process.env.LOCALAPPDATA}\\Programs\\DockerDesktop\\resources\\bin\\docker.exe`
      : '',
    'C:\\Program Files\\Docker\\Docker\\resources\\bin\\docker.exe',
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  return 'docker';
}

export const env = {
  port: Number(process.env.PORT) || 5000,
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  nodeEnv: process.env.NODE_ENV || 'development',
  geminiApiKey: rawKey,
  geminiModel: process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite',
  geminiConfigured: Boolean(rawKey && !PLACEHOLDER_KEYS.has(rawKey)),
    db: {
    host: process.env.DB_HOST?.trim() || '127.0.0.1',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER?.trim() || 'root',
    password: process.env.DB_PASSWORD ?? '',
    database: process.env.DB_NAME?.trim() || 'codefix_ai',
    ssl: dbSsl,
  },
  jwt: {
    secret: rawJwtSecret,
    expiresIn: process.env.JWT_EXPIRES_IN?.trim() || '7d',
    configured: Boolean(
      rawJwtSecret &&
        !PLACEHOLDER_SECRETS.has(rawJwtSecret) &&
        rawJwtSecret.length >= 16
    ),
  },
  sandbox: {
    dockerBin: resolveDockerBinary(),
    timeoutMs: Number(process.env.SANDBOX_TIMEOUT_MS) || 5000,
    compileTimeoutMs: Number(process.env.SANDBOX_COMPILE_TIMEOUT_MS) || 10000,
    memoryMb: Number(process.env.SANDBOX_MEMORY_MB) || 128,
    cpus: process.env.SANDBOX_CPUS?.trim() || '0.5',
    pidsLimit: Number(process.env.SANDBOX_PIDS_LIMIT) || 32,
    maxConcurrent: Number(process.env.SANDBOX_MAX_CONCURRENT) || 4,
    maxCodeBytes: 50 * 1024,
    maxStdinBytes: 10 * 1024,
    maxOutputBytes: 64 * 1024,
    rateLimitMax: Number(process.env.EXECUTE_RATE_LIMIT_MAX) || 15,
    rateLimitWindowMs: Number(process.env.EXECUTE_RATE_LIMIT_WINDOW_MS) || 60000,
  },
  rateLimit: {
    authMax: Number(process.env.AUTH_RATE_LIMIT_MAX) || 15,
    authWindowMs: Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS) || 60000,
    aiMax: Number(process.env.AI_RATE_LIMIT_MAX) || 20,
    aiWindowMs: Number(process.env.AI_RATE_LIMIT_WINDOW_MS) || 60000,
  },
};
