import mysql from 'mysql2/promise';
import { env } from '../config/env.js';

let pool = null;

const USERS_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS users (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_users_email (email)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

const HISTORY_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS analysis_history (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id INT UNSIGNED NOT NULL,
    action_type ENUM('debug', 'explain', 'optimize') NOT NULL,
    language VARCHAR(32) NOT NULL,
    original_code MEDIUMTEXT NOT NULL,
    error_message TEXT NULL,
    result_json LONGTEXT NOT NULL,
    model VARCHAR(100) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_history_user_created (user_id, created_at DESC),
    CONSTRAINT fk_history_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

const EXECUTION_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS execution_runs (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id INT UNSIGNED NOT NULL,
    language VARCHAR(32) NOT NULL,
    source_type ENUM('original', 'corrected') NOT NULL DEFAULT 'original',
    source_code MEDIUMTEXT NOT NULL,
    stdin_text TEXT NULL,
    status ENUM('running', 'success', 'failed', 'compilation_error', 'runtime_error', 'timeout', 'stopped') NOT NULL,
    stdout MEDIUMTEXT NULL,
    stderr MEDIUMTEXT NULL,
    compile_output MEDIUMTEXT NULL,
    exit_code INT NULL,
    execution_time_ms INT UNSIGNED NULL,
    memory_kb INT UNSIGNED NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_exec_user_created (user_id, created_at DESC),
    CONSTRAINT fk_exec_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

export async function initDatabase() {
  const bootstrapConnection = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
  });

  try {
    const safeDbName = env.db.database.replace(/`/g, '');
    await bootstrapConnection.query(
      `CREATE DATABASE IF NOT EXISTS \`${safeDbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
  } finally {
    await bootstrapConnection.end();
  }

  pool = mysql.createPool({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    database: env.db.database,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
  });

  await pool.query(USERS_TABLE_SQL);
  await pool.query(HISTORY_TABLE_SQL);
  await pool.query(EXECUTION_TABLE_SQL);

  return pool;
}

export function getPool() {
  if (!pool) {
    throw new Error('Database pool is not initialized.');
  }
  return pool;
}

export async function checkDatabaseHealth() {
  if (!pool) {
    return false;
  }

  try {
    await pool.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}
