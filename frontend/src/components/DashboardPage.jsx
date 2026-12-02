import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { apiRequest } from '../utils/apiClient.js';
import { SUPPORTED_LANGUAGES } from '../constants/languages.js';

const ACTION_LABELS = {
  debug: 'Debug',
  explain: 'Explain',
  optimize: 'Optimize',
};

function formatTimestamp(isoOrSql) {
  if (!isoOrSql) return '—';
  const parsed = new Date(isoOrSql);
  if (Number.isNaN(parsed.getTime())) return String(isoOrSql);
  return parsed.toLocaleString();
}

function renderSavedResultSummary(item) {
  if (!item?.result) return null;

  if (item.actionType === 'debug') {
    return (
      <div className="result-sections">
        <div className="result-block">
          <h4 className="result-heading">Error Type</h4>
          <p className="result-text">{item.result.errorType}</p>
        </div>
        <div className="result-block">
          <h4 className="result-heading">Error Explanation</h4>
          <p className="result-text">{item.result.errorExplanation}</p>
        </div>
        {item.result.correctedCode && (
          <div className="result-block">
            <h4 className="result-heading">Corrected Code</h4>
            <pre className="corrected-code-box">
              <code>{item.result.correctedCode}</code>
            </pre>
          </div>
        )}
      </div>
    );
  }

  if (item.actionType === 'explain') {
    return (
      <div className="result-sections">
        <div className="result-block">
          <h4 className="result-heading">Simple Summary</h4>
          <p className="result-text">{item.result.simpleSummary}</p>
        </div>
        <div className="result-block">
          <h4 className="result-heading">Program Logic</h4>
          <p className="result-text">{item.result.programLogic}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="result-sections">
      <div className="result-block">
        <h4 className="result-heading">Behavior Preservation</h4>
        <p className="result-text">{item.result.behaviorNotes}</p>
      </div>
      {item.result.optimizedCode && (
        <div className="result-block">
          <h4 className="result-heading">Optimized Code</h4>
          <pre className="corrected-code-box">
            <code>{item.result.optimizedCode}</code>
          </pre>
        </div>
      )}
    </div>
  );
}

export default function DashboardPage({
  onLoadHistoryItem,
  onOpenWorkspace,
  onNotify,
}) {
  const { user, token, logout } = useAuth();
  const [stats, setStats] = useState(null);
  const [historyItems, setHistoryItems] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);

  const [actionFilter, setActionFilter] = useState('all');
  const [languageFilter, setLanguageFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState('');

  const loadDashboardData = useCallback(async () => {
    if (!token) return;

    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (actionFilter !== 'all') params.set('actionType', actionFilter);
      if (languageFilter !== 'all') params.set('language', languageFilter);

      const query = params.toString();
      const [dashboardData, historyData] = await Promise.all([
        apiRequest('/api/dashboard', { token }),
        apiRequest(`/api/history${query ? `?${query}` : ''}`, { token }),
      ]);

      setStats(dashboardData.stats);
      setHistoryItems(historyData.items || []);
      setSelectedItem((prev) => {
        if (!prev) return historyData.items?.[0] || null;
        return (
          historyData.items?.find((item) => item.id === prev.id) ||
          historyData.items?.[0] ||
          null
        );
      });
    } catch (err) {
      if (err?.status === 401) {
        logout();
        return;
      }
      setError(
        err instanceof Error ? err.message : 'Failed to load dashboard data.'
      );
    } finally {
      setLoading(false);
    }
  }, [token, actionFilter, languageFilter, logout]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  async function handleDeleteItem(itemId) {
    if (!token || deletingId) return;

    setDeletingId(itemId);
    try {
      await apiRequest(`/api/history/${itemId}`, {
        method: 'DELETE',
        token,
      });
      onNotify?.('success', 'History entry deleted.');
      await loadDashboardData();
    } catch (err) {
      if (err?.status === 401) {
        logout();
        return;
      }
      onNotify?.(
        'error',
        err instanceof Error ? err.message : 'Failed to delete history entry.'
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="dashboard-shell">
      <section className="panel dashboard-hero" aria-label="User profile overview">
        <div className="dashboard-hero-main">
          <div>
            <span className="phase-chip">Protected Dashboard</span>
            <h1 className="dashboard-title">Welcome, {user?.name}</h1>
            <p className="panel-hint">
              Signed in as <strong>{user?.email}</strong> · Member since{' '}
              {formatTimestamp(user?.createdAt)}
            </p>
          </div>
          <div className="dashboard-hero-actions">
            <button
              type="button"
              className="btn-primary"
              onClick={onOpenWorkspace}
            >
              Open Code Editor
            </button>
            <button
              type="button"
              className="btn-secondary btn-danger-ghost"
              onClick={logout}
            >
              Logout
            </button>
          </div>
        </div>

        <div className="stats-grid">
          <div className="stat-card">
            <span className="stat-label">Total Analyses</span>
            <strong className="stat-value">{stats?.totalCount ?? 0}</strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">Debug Runs</span>
            <strong className="stat-value">{stats?.byAction?.debug ?? 0}</strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">Explanations</span>
            <strong className="stat-value">{stats?.byAction?.explain ?? 0}</strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">Optimizations</span>
            <strong className="stat-value">{stats?.byAction?.optimize ?? 0}</strong>
          </div>
        </div>
      </section>

      <section className="panel" aria-label="Saved analysis history">
        <div className="panel-header dashboard-filters-header">
          <div className="panel-title-group">
            <h2 className="panel-title">Your Saved History</h2>
            <span className="optional-tag">
              {historyItems.length} {historyItems.length === 1 ? 'item' : 'items'}
            </span>
          </div>

          <div className="dashboard-filters">
            <select
              aria-label="Filter by action type"
              className="filter-select"
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
            >
              <option value="all">All Actions</option>
              <option value="debug">Debug</option>
              <option value="explain">Explain</option>
              <option value="optimize">Optimize</option>
            </select>

            <select
              aria-label="Filter by programming language"
              className="filter-select"
              value={languageFilter}
              onChange={(e) => setLanguageFilter(e.target.value)}
            >
              <option value="all">All Languages</option>
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.id} value={lang.id}>
                  {lang.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="btn-secondary"
              onClick={loadDashboardData}
              disabled={loading}
            >
              {loading ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        </div>

        {error && (
          <div className="error-box" role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <div className="loading-box" role="status">
            <span className="spinner" aria-hidden="true" />
            <span>Loading your saved history...</span>
          </div>
        ) : historyItems.length === 0 ? (
          <p className="panel-hint">
            No saved history entries match your current filter. Run{' '}
            <strong>Debug Code</strong>, <strong>Explain Code</strong>, or{' '}
            <strong>Optimize Code</strong> in the workspace while signed in to save
            sessions automatically.
          </p>
        ) : (
          <div className="history-split">
            <ul className="history-list">
              {historyItems.map((item) => {
                const isSelected = selectedItem?.id === item.id;
                return (
                  <li
                    key={item.id}
                    className={`history-card ${isSelected ? 'selected' : ''}`}
                  >
                    <div className="history-card-top">
                      <div className="history-badges">
                        <span className="line-pill">
                          {ACTION_LABELS[item.actionType] || item.actionType}
                        </span>
                        <span className="optional-tag">{item.language}</span>
                      </div>
                      <span className="history-date">
                        {formatTimestamp(item.createdAt)}
                      </span>
                    </div>

                    <pre className="history-preview">
                      <code>{item.originalCode.slice(0, 140)}</code>
                    </pre>

                    <div className="history-card-actions">
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => setSelectedItem(item)}
                      >
                        {isSelected ? 'Viewing' : 'Inspect'}
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => onLoadHistoryItem?.(item)}
                      >
                        Load in Editor
                      </button>
                      <button
                        type="button"
                        className="btn-secondary btn-danger-ghost"
                        onClick={() => handleDeleteItem(item.id)}
                        disabled={deletingId === item.id}
                      >
                        {deletingId === item.id ? 'Deleting...' : 'Delete'}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            {selectedItem && (
              <div className="history-detail">
                <div className="panel-header">
                  <div className="panel-title-group">
                    <h3 className="panel-title">
                      {ACTION_LABELS[selectedItem.actionType] || selectedItem.actionType}{' '}
                      Details
                    </h3>
                    <span className="optional-tag">{selectedItem.language}</span>
                  </div>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => onLoadHistoryItem?.(selectedItem)}
                  >
                    Load in Editor
                  </button>
                </div>

                <div className="result-block">
                  <h4 className="result-heading">Submitted Code</h4>
                  <pre className="corrected-code-box">
                    <code>{selectedItem.originalCode}</code>
                  </pre>
                </div>

                {selectedItem.errorMessage && (
                  <div className="result-block">
                    <h4 className="result-heading">Error / Stack Trace</h4>
                    <pre className="corrected-code-box">
                      <code>{selectedItem.errorMessage}</code>
                    </pre>
                  </div>
                )}

                {renderSavedResultSummary(selectedItem)}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
