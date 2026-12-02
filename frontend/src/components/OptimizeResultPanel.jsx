import { useState } from 'react';
import { copyTextToClipboard } from '../utils/clipboard.js';
import { isValidCodeString } from './DiffViewerPanel.jsx';

export default function OptimizeResultPanel({
  result,
  loading,
  error,
  onNotify,
}) {
  const [copiedCode, setCopiedCode] = useState(false);
  const hasValidOptimized = isValidCodeString(result?.optimizedCode);

  async function handleCopyOptimized() {
    if (!hasValidOptimized) {
      onNotify?.('error', 'Optimized code is empty or invalid.');
      return;
    }

    try {
      const ok = await copyTextToClipboard(result.optimizedCode);
      if (ok) {
        setCopiedCode(true);
        onNotify?.('success', 'Optimized code copied to clipboard.');
        window.setTimeout(() => setCopiedCode(false), 1800);
      }
    } catch {
      onNotify?.('error', 'Failed to copy optimized code to clipboard.');
    }
  }

  return (
    <section className="panel" aria-label="AI code optimization">
      <div className="panel-header">
        <div className="panel-title-group">
          <h2 className="panel-title">AI Code Optimization</h2>
          {result?.model && <span className="optional-tag">{result.model}</span>}
        </div>
        {result && !loading && (
          <span className="result-badge badge-success">Behavior Preserved</span>
        )}
      </div>

      {loading && (
        <div className="loading-box" role="status" aria-live="polite">
          <span className="spinner" aria-hidden="true" />
          <span>Optimizing code with Gemini AI...</span>
        </div>
      )}

      {!loading && error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}

      {!loading && !error && !result && (
        <p className="panel-hint">
          Click <strong>Optimize Code</strong> in the editor toolbar to detect
          inefficiencies, generate an optimized version, and compare changes in the Monaco
          Diff Editor.
        </p>
      )}

      {!loading && !error && result && (
        <div className="result-sections">
          <div className="result-block">
            <h3 className="result-heading">Behavior Preservation</h3>
            <p className="result-text">{result.behaviorNotes}</p>
          </div>

          <div className="result-block">
            <h3 className="result-heading">
              Inefficiencies Identified ({result.inefficiencies?.length ?? 0})
            </h3>
            {result.inefficiencies?.length ? (
              <ul className="suggestion-list">
                {result.inefficiencies.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="result-muted">No major inefficiencies identified.</p>
            )}
          </div>

          <div className="result-block">
            <h3 className="result-heading">
              Key Optimizations ({result.optimizationExplanations?.length ?? 0})
            </h3>
            {result.optimizationExplanations?.length ? (
              <ul className="line-issue-list">
                {result.optimizationExplanations.map((opt, idx) => (
                  <li key={`${opt.title}-${idx}`} className="line-issue-item">
                    <span className="opt-title">{opt.title}</span>
                    <p className="result-text">{opt.detail}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="result-muted">No optimization details returned.</p>
            )}
          </div>

          <div className="result-block">
            <div className="result-heading-row">
              <h3 className="result-heading">Optimized Code</h3>
              <button
                type="button"
                className="btn-secondary"
                onClick={handleCopyOptimized}
                disabled={!hasValidOptimized}
              >
                {copiedCode ? 'Copied Code' : 'Copy Code'}
              </button>
            </div>
            {hasValidOptimized ? (
              <pre className="corrected-code-box">
                <code>{result.optimizedCode}</code>
              </pre>
            ) : (
              <p className="result-muted">
                No valid optimized code was returned by Gemini for this request.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
