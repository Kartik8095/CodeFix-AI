const DEFAULT_LANGUAGES = ['Python', 'Java', 'C', 'C++', 'JavaScript'];

const LANGUAGE_LABELS = {
  python: 'Python',
  java: 'Java',
  c: 'C',
  cpp: 'C++',
  javascript: 'JavaScript',
};

export default function BackendStatusPanel({
  health,
  loading,
  error,
  onRefresh,
}) {
  const languages = health?.supportedLanguages
    ? health.supportedLanguages.map((lang) => LANGUAGE_LABELS[lang] || lang)
    : DEFAULT_LANGUAGES;

  return (
    <section className="panel" aria-label="Backend health and system status">
      <div className="panel-header">
        <h2 className="panel-title">Backend Health (/api/health)</h2>
        <button
          type="button"
          className="btn-secondary"
          onClick={onRefresh}
          disabled={loading}
        >
          {loading ? 'Refreshing...' : 'Re-check'}
        </button>
      </div>

      {error ? (
        <div className="error-box">{error}</div>
      ) : (
        <div className="meta-list">
          <div className="meta-row">
            <span className="meta-key">Service</span>
            <span className="meta-val">{health?.service ?? '—'}</span>
          </div>
          <div className="meta-row">
            <span className="meta-key">Status</span>
            <span className="meta-val">{health?.status ?? '—'}</span>
          </div>
          <div className="meta-row">
            <span className="meta-key">Gemini API Key</span>
            <span className="meta-val">
              {health
                ? health.geminiConfigured
                  ? 'Configured'
                  : 'Pending'
                : '—'}
            </span>
          </div>
          <div className="meta-row">
            <span className="meta-key">MySQL Database</span>
            <span className="meta-val">
              {health
                ? health.databaseConnected
                  ? 'Connected'
                  : 'Offline'
                : '—'}
            </span>
          </div>
          <div className="meta-row">
            <span className="meta-key">Docker Sandbox</span>
            <span className="meta-val">
              {health
                ? health.sandboxReady
                  ? 'Ready'
                  : 'Unavailable'
                : '—'}
            </span>
          </div>
          <div className="meta-row">
            <span className="meta-key">Environment</span>
            <span className="meta-val">{health?.environment ?? '—'}</span>
          </div>
        </div>
      )}

      <div className="lang-chip-group">
        <span className="panel-sublabel">Supported Languages</span>
        <div className="lang-list">
          {languages.map((lang) => (
            <span key={lang} className="lang-chip">
              {lang}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
