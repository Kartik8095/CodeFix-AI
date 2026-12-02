import { getPool } from '../config/db.js';

function mapHistoryRow(row) {
  let parsedResult = null;
  try {
    parsedResult = JSON.parse(row.result_json);
  } catch {
    parsedResult = null;
  }

  return {
    id: row.id,
    userId: row.user_id,
    actionType: row.action_type,
    language: row.language,
    originalCode: row.original_code,
    errorMessage: row.error_message || '',
    result: parsedResult,
    model: row.model || '',
    createdAt: row.created_at,
  };
}

export async function saveHistoryEntry({
  userId,
  actionType,
  language,
  originalCode,
  errorMessage,
  result,
}) {
  const pool = getPool();
  const [insertResult] = await pool.query(
    `INSERT INTO analysis_history
      (user_id, action_type, language, original_code, error_message, result_json, model)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      userId,
      actionType,
      language,
      originalCode,
      errorMessage || null,
      JSON.stringify(result),
      result?.model || null,
    ]
  );

  return insertResult.insertId;
}

export async function listUserHistory(
  userId,
  { actionType, language, limit = 50 } = {}
) {
  const pool = getPool();
  const conditions = ['user_id = ?'];
  const params = [userId];

  if (actionType) {
    conditions.push('action_type = ?');
    params.push(actionType);
  }

  if (language) {
    conditions.push('language = ?');
    params.push(language);
  }

  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
  params.push(safeLimit);

  const [rows] = await pool.query(
    `SELECT id, user_id, action_type, language, original_code, error_message, result_json, model, created_at
     FROM analysis_history
     WHERE ${conditions.join(' AND ')}
     ORDER BY created_at DESC, id DESC
     LIMIT ?`,
    params
  );

  return rows.map(mapHistoryRow);
}

async function assertHistoryOwnership(entryId, userId) {
  const pool = getPool();
  const [rows] = await pool.query(
    `SELECT id, user_id, action_type, language, original_code, error_message, result_json, model, created_at
     FROM analysis_history
     WHERE id = ?
     LIMIT 1`,
    [entryId]
  );

  if (!rows.length) {
    const err = new Error('History entry not found.');
    err.status = 404;
    throw err;
  }

  if (rows[0].user_id !== userId) {
    const err = new Error('You do not have permission to access this history entry.');
    err.status = 403;
    throw err;
  }

  return rows[0];
}

export async function getUserHistoryEntry(entryId, userId) {
  const row = await assertHistoryOwnership(entryId, userId);
  return mapHistoryRow(row);
}

export async function deleteUserHistoryEntry(entryId, userId) {
  await assertHistoryOwnership(entryId, userId);
  const pool = getPool();
  await pool.query(
    'DELETE FROM analysis_history WHERE id = ? AND user_id = ?',
    [entryId, userId]
  );
  return { deleted: true, id: entryId };
}

export async function getUserDashboardSummary(userId) {
  const pool = getPool();

  const [actionRows] = await pool.query(
    `SELECT action_type, COUNT(*) AS count
     FROM analysis_history
     WHERE user_id = ?
     GROUP BY action_type`,
    [userId]
  );

  const [languageRows] = await pool.query(
    `SELECT language, COUNT(*) AS count
     FROM analysis_history
     WHERE user_id = ?
     GROUP BY language`,
    [userId]
  );

  const recentItems = await listUserHistory(userId, { limit: 5 });

  const byAction = { debug: 0, explain: 0, optimize: 0 };
  let totalCount = 0;
  for (const row of actionRows) {
    const count = Number(row.count) || 0;
    byAction[row.action_type] = count;
    totalCount += count;
  }

  const byLanguage = {};
  for (const row of languageRows) {
    byLanguage[row.language] = Number(row.count) || 0;
  }

  return {
    totalCount,
    byAction,
    byLanguage,
    recentItems,
  };
}
