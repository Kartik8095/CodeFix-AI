import { useState } from 'react';
import { copyTextToClipboard } from '../utils/clipboard.js';
import { isValidCorrectedCode } from './DiffViewerPanel.jsx';

function getErrorBadgeClass(errorType = '') {
  const lower = errorType.toLowerCase();
  if (lower.includes('no error')) return 'badge-success';
  if (lower.includes('potential') || lower.includes('warning')) return 'badge-warning';
  return 'badge-danger';
}

export default function DebugResultPanel({ result, loading, error, onNotify }) {
  const [copiedFix, setCopiedFix] = useState(false);
  const hasValidFix = isValidCorrectedCode(result?.correctedCode);

  async function handleCopyCorrected() {
    if (!hasValidFix) {
      onNotify?.('error', 'Corrected code is empty or invalid.');
      return;
    }

    try {
      const ok = await copyTextToClipboard(result.correctedCode);
      if (ok) {
        setCopiedFix(true);
        onNotify?.('success', 'Corrected code copied to clipboard.');
        window.setTimeout(() => setCopiedFix(false), 1800);
      }
    } catch {
      setCopiedFix(false);
      onNotify?.('error', 'Failed to copy corrected code to clipboard.');
    }
  }

  return (
    <section className="panel" aria-label="AI debugging results">
      <div className="panel-header">
        <div className="panel-title-group">
          <h2 className="panel-title">AI Debugging Results</h2>
          {result?.model && <span className="optional-tag">{result.model}</span>}
        </div>
        {result?.errorType && !loading && (
          <span className={`result-badge ${getErrorBadgeClass(result.errorType)}`}>
            {result.errorType}
          </span>
        )}
      </div>

      {loading && (
        <div className="loading-box" role="status" aria-live="polite">
          <span className="spinner" aria-hidden="true" />
          <span>Analyzing code with Gemini AI...</span>
        </div>
      )}

      {!loading && error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}

      {!loading && !error && !result && (
        <p className="panel-hint">
          Run <strong>Debug Code</strong> to inspect syntax, runtime, logical, and potential
          edge-case issues using Gemini AI.
        </p>
      )}

      {!loading && !error && result && (
        <div className="result-sections">
          <div className="result-block">
            <h3 className="result-heading">Error Explanation</h3>
            <p className="result-text">{result.errorExplanation}</p>
          </div>

          <div className="result-block">
            <h3 className="result-heading">
              Problematic Lines ({result.problematicLines?.length ?? 0})
            </h3>
            {result.problematicLines?.length ? (
              <ul className="line-issue-list">
                {result.problematicLines.map((item, idx) => (
                  <li key={`${item.line}-${idx}`} className="line-issue-item">
                    <div className="line-issue-meta">
                      <span className="line-pill">Line {item.line}</span>
                      {item.code && <code className="inline-snippet">{item.code}</code>}
                    </div>
                    <p className="result-text">{item.issue}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="result-muted">No problematic lines reported.</p>
            )}
          </div>

          <div className="result-block">
            <div className="result-heading-row">
              <h3 className="result-heading">Corrected Code</h3>
              <button
                type="button"
                className="btn-secondary"
                onClick={handleCopyCorrected}
                disabled={!hasValidFix}
              >
                {copiedFix ? 'Copied Fix' : 'Copy Fix'}
              </button>
            </div>
            {hasValidFix ? (
              <pre className="corrected-code-box">
                <code>{result.correctedCode}</code>
              </pre>
            ) : (
              <p className="result-muted">
                No valid corrected code was returned by Gemini for this request.
              </p>
            )}
          </div>

          <div className="result-block">
            <h3 className="result-heading">Correction Explanation</h3>
            <p className="result-text">{result.correctionExplanation}</p>
          </div>

          <div className="result-block">
            <h3 className="result-heading">Optimization Suggestions</h3>
            {result.optimizationSuggestions?.length ? (
              <ul className="suggestion-list">
                {result.optimizationSuggestions.map((suggestion, idx) => (
                  <li key={idx}>{suggestion}</li>
                ))}
              </ul>
            ) : (
              <p className="result-muted">No extra optimization suggestions.</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
