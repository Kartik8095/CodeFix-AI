function getRatingBadgeClass(rating = '') {
  const lower = rating.toLowerCase();
  if (lower.includes('good') || lower.includes('high') || lower.includes('strong')) {
    return 'badge-success';
  }
  if (lower.includes('need') || lower.includes('poor') || lower.includes('low')) {
    return 'badge-danger';
  }
  return 'badge-warning';
}

export default function QualityAnalysisPanel({
  result,
  loading,
  error,
  hasCode,
  onAnalyzeQuality,
}) {
  return (
    <section className="panel" aria-label="Code quality analysis">
      <div className="panel-header">
        <div className="panel-title-group">
          <h2 className="panel-title">Code Quality Analysis</h2>
          {result?.readabilityRating && !loading && (
            <span
              className={`result-badge ${getRatingBadgeClass(
                result.readabilityRating
              )}`}
            >
              {result.readabilityRating}
            </span>
          )}
        </div>

        <button
          type="button"
          className="btn-secondary"
          onClick={onAnalyzeQuality}
          disabled={!hasCode || loading}
        >
          {loading ? 'Analyzing...' : 'Analyze Quality'}
        </button>
      </div>

      {loading && (
        <div className="loading-box" role="status" aria-live="polite">
          <span className="spinner" aria-hidden="true" />
          <span>Analyzing readability and code quality...</span>
        </div>
      )}

      {!loading && error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}

      {!loading && !error && !result && (
        <p className="panel-hint">
          Evaluate readability, maintainability, language best practices, and potential
          performance bottlenecks with Gemini AI.
        </p>
      )}

      {!loading && !error && result && (
        <div className="result-sections">
          <div className="result-block">
            <h3 className="result-heading">Readability</h3>
            <p className="result-text">{result.readabilityAnalysis}</p>
          </div>

          <div className="result-block">
            <h3 className="result-heading">
              Maintainability Issues ({result.maintainabilityIssues?.length ?? 0})
            </h3>
            {result.maintainabilityIssues?.length ? (
              <ul className="suggestion-list">
                {result.maintainabilityIssues.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="result-muted">No maintainability issues flagged.</p>
            )}
          </div>

          <div className="result-block">
            <h3 className="result-heading">
              Best Practices ({result.bestPractices?.length ?? 0})
            </h3>
            {result.bestPractices?.length ? (
              <ul className="suggestion-list">
                {result.bestPractices.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="result-muted">No additional best-practice suggestions.</p>
            )}
          </div>

          <div className="result-block">
            <h3 className="result-heading">
              Potential Performance Issues ({result.performanceIssues?.length ?? 0})
            </h3>
            {result.performanceIssues?.length ? (
              <ul className="suggestion-list">
                {result.performanceIssues.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="result-muted">No performance issues flagged.</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
