import crypto from 'node:crypto';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { env } from '../config/env.js';
import { getPool } from '../config/db.js';

const activeExecutions = new Map();
let reservedExecutionSlots = 0;

export function tryAcquireExecutionSlot() {
  if (reservedExecutionSlots >= env.sandbox.maxConcurrent) {
    return false;
  }
  reservedExecutionSlots += 1;
  return true;
}

export function releaseExecutionSlot() {
  if (reservedExecutionSlots > 0) {
    reservedExecutionSlots -= 1;
  }
}

function buildSanitizedDockerEnv() {
  const dockerDir = path.dirname(env.sandbox.dockerBin);
  const basePath = process.env.PATH || process.env.Path || '';
  const mergedPath =
    dockerDir && dockerDir !== '.' ? `${dockerDir};${basePath}` : basePath;

  const cleanEnv = { PATH: mergedPath };
  for (const key of [
    'SystemRoot',
    'SYSTEMROOT',
    'TEMP',
    'TMP',
    'USERPROFILE',
    'LOCALAPPDATA',
    'APPDATA',
    'HOMEDRIVE',
    'HOMEPATH',
  ]) {
    if (process.env[key]) {
      cleanEnv[key] = process.env[key];
    }
  }
  return cleanEnv;
}

function resolveJavaClassName(code) {
  const match = code.match(
    /\bpublic\s+(?:final\s+|abstract\s+)?class\s+([A-Za-z_][A-Za-z0-9_]*)\b/
  );
  return match ? match[1] : 'Main';
}

function getLanguageSpec(language, code) {
  switch (language) {
    case 'python':
      return {
        image: 'python:3.12-alpine',
        fileName: 'main.py',
        tmpfsWorkFlags: 'rw,noexec,nosuid,nodev,size=64m',
        memoryMb: env.sandbox.memoryMb,
        compileCmd: null,
        runCmd: ['python3', '-u', '/work/main.py'],
      };
    case 'javascript':
      return {
        image: 'node:22-alpine',
        fileName: 'index.js',
        tmpfsWorkFlags: 'rw,noexec,nosuid,nodev,size=64m',
        memoryMb: env.sandbox.memoryMb,
        compileCmd: null,
        runCmd: ['node', '/work/index.js'],
      };
    case 'java': {
      const className = resolveJavaClassName(code);
      const fileName = `${className}.java`;
      return {
        image: 'eclipse-temurin:21-jdk-alpine',
        fileName,
        tmpfsWorkFlags: 'rw,noexec,nosuid,nodev,size=64m',
        memoryMb: Math.max(env.sandbox.memoryMb, 256),
        compileCmd: ['javac', '-J-Xmx128m', '-d', '/work', `/work/${fileName}`],
        runCmd: ['java', '-Xmx128m', '-cp', '/work', className],
      };
    }
    case 'c':
      return {
        image: 'codefix-c-cpp:latest',
        fileName: 'main.c',
        tmpfsWorkFlags: 'rw,exec,nosuid,nodev,size=64m',
        memoryMb: env.sandbox.memoryMb,
        compileCmd: [
          'gcc',
          '-O2',
          '-Wall',
          '-Wextra',
          '/work/main.c',
          '-o',
          '/work/app',
          '-lm',
        ],
        runCmd: ['/work/app'],
      };
    case 'cpp':
      return {
        image: 'codefix-c-cpp:latest',
        fileName: 'main.cpp',
        tmpfsWorkFlags: 'rw,exec,nosuid,nodev,size=64m',
        memoryMb: env.sandbox.memoryMb,
        compileCmd: [
          'g++',
          '-std=c++17',
          '-O2',
          '-Wall',
          '-Wextra',
          '/work/main.cpp',
          '-o',
          '/work/app',
        ],
        runCmd: ['/work/app'],
      };
    default:
      return null;
  }
}

function runDockerCommand(args, { input, timeoutMs, maxOutputBytes, onSpawn } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(env.sandbox.dockerBin, args, {
      shell: false,
      windowsHide: true,
      env: buildSanitizedDockerEnv(),
    });

    if (onSpawn) {
      onSpawn(child);
    }

    const stdoutChunks = [];
    const stderrChunks = [];
    let stdoutBytes = 0;
    let stderrBytes = 0;
    let rawOutputBytes = 0;
    let stdoutTruncated = false;
    let stderrTruncated = false;
    let outputOverflow = false;
    let timedOut = false;
    let settled = false;

    const maxStreamBytes = maxOutputBytes || env.sandbox.maxOutputBytes;
    const hardFloodBytes = maxStreamBytes * 4;

    let timer = null;
    if (timeoutMs) {
      timer = setTimeout(() => {
        timedOut = true;
        try {
          child.kill('SIGKILL');
        } catch {
          // ignore
        }
      }, timeoutMs);
    }

    child.stdout.on('data', (chunk) => {
      rawOutputBytes += chunk.length;
      if (stdoutBytes < maxStreamBytes) {
        const remaining = maxStreamBytes - stdoutBytes;
        const slice = chunk.length > remaining ? chunk.subarray(0, remaining) : chunk;
        stdoutChunks.push(slice);
        stdoutBytes += slice.length;
        if (chunk.length > remaining) stdoutTruncated = true;
      } else {
        stdoutTruncated = true;
      }

      if (rawOutputBytes > hardFloodBytes && !outputOverflow) {
        outputOverflow = true;
        try {
          child.kill('SIGKILL');
        } catch {
          // ignore
        }
      }
    });

    child.stderr.on('data', (chunk) => {
      rawOutputBytes += chunk.length;
      if (stderrBytes < maxStreamBytes) {
        const remaining = maxStreamBytes - stderrBytes;
        const slice = chunk.length > remaining ? chunk.subarray(0, remaining) : chunk;
        stderrChunks.push(slice);
        stderrBytes += slice.length;
        if (chunk.length > remaining) stderrTruncated = true;
      } else {
        stderrTruncated = true;
      }

      if (rawOutputBytes > hardFloodBytes && !outputOverflow) {
        outputOverflow = true;
        try {
          child.kill('SIGKILL');
        } catch {
          // ignore
        }
      }
    });

    child.on('error', (err) => {
      if (timer) clearTimeout(timer);
      if (settled) return;
      settled = true;
      reject(err);
    });

    child.on('close', (code) => {
      if (timer) clearTimeout(timer);
      if (settled) return;
      settled = true;

      let stdout = Buffer.concat(stdoutChunks).toString('utf8');
      let stderr = Buffer.concat(stderrChunks).toString('utf8');
      if (stdoutTruncated) {
        stdout += '\n[Output truncated at 64 KB limit]';
      }
      if (stderrTruncated) {
        stderr += '\n[Error output truncated at 64 KB limit]';
      }

      resolve({
        exitCode: typeof code === 'number' ? code : 1,
        stdout,
        stderr,
        timedOut,
        outputOverflow,
      });
    });

    child.stdin.on('error', () => {
      // Child may exit before consuming all stdin
    });

    if (input !== undefined && input !== null) {
      child.stdin.end(input, 'utf8');
    } else {
      child.stdin.end();
    }
  });
}

async function forceRemoveContainer(containerName) {
  if (!containerName) return;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const res = await runDockerCommand(['rm', '-f', containerName], {
        timeoutMs: 10000,
      });
      if (res.exitCode === 0) return;
    } catch {
      // Retry cleanup once
    }
  }
}

async function readPeakMemoryKb(containerName) {
  try {
    const res = await runDockerCommand(
      ['exec', containerName, 'cat', '/sys/fs/cgroup/memory.peak'],
      { timeoutMs: 2000 }
    );
    if (res.exitCode === 0) {
      const bytes = Number(res.stdout.trim());
      if (Number.isFinite(bytes) && bytes > 0) {
        return Math.round(bytes / 1024);
      }
    }
  } catch {
    // Fallback if cgroup metric unavailable
  }
  return null;
}

function mapExecutionRow(row) {
  return {
    executionId: row.id,
    userId: row.user_id,
    language: row.language,
    sourceType: row.source_type,
    status: row.status,
    stdout: row.stdout || '',
    stderr: row.stderr || '',
    compileOutput: row.compile_output || '',
    exitCode: row.exit_code,
    executionTimeMs: row.execution_time_ms,
    memoryKb: row.memory_kb,
    createdAt: row.created_at,
  };
}

export async function createExecutionRecord({
  userId,
  language,
  sourceType,
  code,
  stdin,
}) {
  const pool = getPool();
  const [result] = await pool.query(
    `INSERT INTO execution_runs
      (user_id, language, source_type, source_code, stdin_text, status)
     VALUES (?, ?, ?, ?, ?, 'running')`,
    [userId, language, sourceType, code, stdin || null]
  );
  return result.insertId;
}

async function updateExecutionRecord(executionId, fields, { onlyIfRunning = false } = {}) {
  const pool = getPool();
  const whereClause = onlyIfRunning
    ? "WHERE id = ? AND status = 'running'"
    : 'WHERE id = ?';
  await pool.query(
    `UPDATE execution_runs
     SET status = ?, stdout = ?, stderr = ?, compile_output = ?, exit_code = ?, execution_time_ms = ?, memory_kb = ?
     ${whereClause}`,
    [
      fields.status,
      fields.stdout || '',
      fields.stderr || '',
      fields.compileOutput || '',
      fields.exitCode ?? null,
      fields.executionTimeMs ?? null,
      fields.memoryKb ?? null,
      executionId,
    ]
  );
}

export async function assertExecutionOwnership(executionId, userId) {
  const pool = getPool();
  const [rows] = await pool.query(
    `SELECT id, user_id, language, source_type, status, stdout, stderr, compile_output, exit_code, execution_time_ms, memory_kb, created_at
     FROM execution_runs
     WHERE id = ?
     LIMIT 1`,
    [executionId]
  );

  if (!rows.length) {
    const err = new Error('Execution record not found.');
    err.status = 404;
    throw err;
  }

  if (rows[0].user_id !== userId) {
    const err = new Error('You do not have permission to access this execution.');
    err.status = 403;
    throw err;
  }

  return rows[0];
}

export async function getUserExecutionRun(executionId, userId) {
  const row = await assertExecutionOwnership(executionId, userId);
  return mapExecutionRow(row);
}

export async function runInDockerSandbox({
  executionId,
  userId,
  language,
  sourceType,
  code,
  stdin = '',
  slotReserved = false,
}) {
  const spec = getLanguageSpec(language, code);
  if (!spec) {
    if (slotReserved) releaseExecutionSlot();
    const err = new Error('Unsupported execution language.');
    err.status = 400;
    throw err;
  }

  let ownsSlot = slotReserved;
  if (!ownsSlot) {
    if (!tryAcquireExecutionSlot()) {
      const err = new Error(
        'Execution sandbox is currently at capacity. Please retry shortly.'
      );
      err.status = 503;
      throw err;
    }
    ownsSlot = true;
  }

  const containerLifetimeSeconds =
    Math.ceil((env.sandbox.compileTimeoutMs + env.sandbox.timeoutMs) / 1000) + 15;

  const containerName = `codefix-exec-${userId}-${executionId}-${crypto
    .randomBytes(4)
    .toString('hex')}`;
  const state = {
    userId,
    containerName,
    activeChild: null,
    stopRequested: false,
  };
  activeExecutions.set(executionId, state);

  const startedAt = Date.now();
  let finalResult = {
    executionId,
    language,
    sourceType,
    status: 'failed',
    stdout: '',
    stderr: '',
    compileOutput: '',
    exitCode: 1,
    executionTimeMs: 0,
    memoryKb: null,
  };

  try {
    const createContainerArgs = [
      'run',
      '-d',
      '--rm',
      '--name',
      containerName,
      '--network=none',
      '--user',
      '65534:65534',
      '--read-only',
      '--tmpfs',
      `/work:${spec.tmpfsWorkFlags}`,
      '--tmpfs',
      '/tmp:rw,noexec,nosuid,nodev,size=16m',
      '--cap-drop=ALL',
      '--security-opt=no-new-privileges',
      `--cpus=${env.sandbox.cpus}`,
      `--memory=${spec.memoryMb}m`,
      `--memory-swap=${spec.memoryMb}m`,
      `--pids-limit=${env.sandbox.pidsLimit}`,
      '--env',
      'HOME=/work',
      '--env',
      'TMPDIR=/tmp',
      spec.image,
      'sleep',
      String(containerLifetimeSeconds),
    ];

    const startRes = await runDockerCommand(createContainerArgs, {
      timeoutMs: 8000,
      onSpawn: (child) => {
        state.activeChild = child;
      },
    });

    if (state.stopRequested) {
      finalResult = {
        ...finalResult,
        status: 'stopped',
        stderr: 'Execution stopped by user.',
        exitCode: 137,
        executionTimeMs: Date.now() - startedAt,
      };
      await updateExecutionRecord(executionId, finalResult, { onlyIfRunning: true });
      return finalResult;
    }

    if (startRes.exitCode !== 0) {
      throw new Error('Execution sandbox failed to initialize.');
    }

    const writeRes = await runDockerCommand(
      [
        'exec',
        '-i',
        containerName,
        'sh',
        '-c',
        'cat > "$1"',
        '_',
        `/work/${spec.fileName}`,
      ],
      {
        input: code,
        timeoutMs: 5000,
        onSpawn: (child) => {
          state.activeChild = child;
        },
      }
    );

    if (writeRes.exitCode !== 0) {
      throw new Error('Failed to load source code into sandbox.');
    }

    if (spec.compileCmd) {
      const compileRes = await runDockerCommand(
        ['exec', containerName, ...spec.compileCmd],
        {
          timeoutMs: env.sandbox.compileTimeoutMs,
          maxOutputBytes: env.sandbox.maxOutputBytes,
          onSpawn: (child) => {
            state.activeChild = child;
          },
        }
      );

      if (state.stopRequested) {
        finalResult = {
          ...finalResult,
          status: 'stopped',
          stderr: 'Execution stopped by user.',
          exitCode: 137,
          executionTimeMs: Date.now() - startedAt,
        };
        await updateExecutionRecord(executionId, finalResult, { onlyIfRunning: true });
        return finalResult;
      }

      if (compileRes.timedOut) {
        const memoryKb = await readPeakMemoryKb(containerName);
        finalResult = {
          ...finalResult,
          status: 'timeout',
          compileOutput: 'Compilation timed out.',
          exitCode: 124,
          executionTimeMs: Date.now() - startedAt,
          memoryKb,
        };
        await updateExecutionRecord(executionId, finalResult, { onlyIfRunning: true });
        return finalResult;
      }

      if (compileRes.exitCode !== 0) {
        const memoryKb = await readPeakMemoryKb(containerName);
        finalResult = {
          ...finalResult,
          status: 'compilation_error',
          compileOutput: [compileRes.stderr, compileRes.stdout]
            .filter(Boolean)
            .join('\n')
            .trim(),
          exitCode: compileRes.exitCode,
          executionTimeMs: Date.now() - startedAt,
          memoryKb,
        };
        await updateExecutionRecord(executionId, finalResult, { onlyIfRunning: true });
        return finalResult;
      }
    }

    const execStart = Date.now();
    const runRes = await runDockerCommand(
      ['exec', '-i', containerName, ...spec.runCmd],
      {
        input: stdin,
        timeoutMs: env.sandbox.timeoutMs,
        maxOutputBytes: env.sandbox.maxOutputBytes,
        onSpawn: (child) => {
          state.activeChild = child;
        },
      }
    );
    const executionTimeMs = Date.now() - execStart;
    const memoryKb = await readPeakMemoryKb(containerName);

    if (state.stopRequested) {
      finalResult = {
        ...finalResult,
        status: 'stopped',
        stdout: runRes.stdout,
        stderr: runRes.stderr || 'Execution stopped by user.',
        exitCode: 137,
        executionTimeMs,
        memoryKb,
      };
      await updateExecutionRecord(executionId, finalResult, { onlyIfRunning: true });
      return finalResult;
    }

    if (runRes.timedOut) {
      finalResult = {
        ...finalResult,
        status: 'timeout',
        stdout: runRes.stdout,
        stderr:
          runRes.stderr ||
          `Execution timed out after ${Math.round(env.sandbox.timeoutMs / 1000)}s.`,
        exitCode: 124,
        executionTimeMs,
        memoryKb,
      };
    } else if (runRes.outputOverflow) {
      finalResult = {
        ...finalResult,
        status: 'runtime_error',
        stdout: runRes.stdout,
        stderr:
          runRes.stderr || 'Execution terminated due to excessive output volume.',
        exitCode: runRes.exitCode || 1,
        executionTimeMs,
        memoryKb,
      };
    } else if (runRes.exitCode === 0) {
      finalResult = {
        ...finalResult,
        status: 'success',
        stdout: runRes.stdout,
        stderr: runRes.stderr,
        exitCode: 0,
        executionTimeMs,
        memoryKb,
      };
    } else {
      const oomHint =
        runRes.exitCode === 137 && !runRes.stderr
          ? `Process killed (memory limit of ${spec.memoryMb} MB exceeded).`
          : '';
      finalResult = {
        ...finalResult,
        status: 'runtime_error',
        stdout: runRes.stdout,
        stderr: runRes.stderr || oomHint || `Program exited with code ${runRes.exitCode}.`,
        exitCode: runRes.exitCode,
        executionTimeMs,
        memoryKb,
      };
    }

    await updateExecutionRecord(executionId, finalResult, { onlyIfRunning: true });
    return finalResult;
  } catch {
    if (state.stopRequested) {
      finalResult = {
        ...finalResult,
        status: 'stopped',
        stderr: 'Execution stopped by user.',
        exitCode: 137,
        executionTimeMs: Date.now() - startedAt,
      };
    } else {
      finalResult = {
        ...finalResult,
        status: 'failed',
        stderr: 'Sandbox execution failed safely without exposing host resources.',
        executionTimeMs: Date.now() - startedAt,
      };
    }
    await updateExecutionRecord(executionId, finalResult, { onlyIfRunning: true }).catch(() => {});
    return finalResult;
  } finally {
    await forceRemoveContainer(containerName);
    activeExecutions.delete(executionId);
    if (ownsSlot) {
      releaseExecutionSlot();
    }
  }
}

export async function stopExecutionRun(executionId, userId) {
  const row = await assertExecutionOwnership(executionId, userId);
  const active = activeExecutions.get(executionId);

  if (active) {
    active.stopRequested = true;
    try {
      active.activeChild?.kill('SIGKILL');
    } catch {
      // ignore
    }
    await forceRemoveContainer(active.containerName);
    await updateExecutionRecord(executionId, {
      status: 'stopped',
      stdout: row.stdout || '',
      stderr: row.stderr || 'Execution stopped by user.',
      compileOutput: row.compile_output || '',
      exitCode: 137,
      executionTimeMs: row.execution_time_ms ?? 0,
      memoryKb: row.memory_kb ?? null,
    });
    return { executionId, status: 'stopped', stopped: true };
  }

  return {
    executionId,
    status: row.status,
    stopped: row.status === 'stopped',
  };
}

export async function checkDockerHealth() {
  try {
    const res = await runDockerCommand(['info', '--format', '{{.ServerVersion}}'], {
      timeoutMs: 2500,
    });
    return res.exitCode === 0 && Boolean(res.stdout.trim());
  } catch {
    return false;
  }
}
