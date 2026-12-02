import { useState } from 'react';
import { copyTextToClipboard } from '../utils/clipboard.js';

export default function ExplainResultPanel({
  session,
  loading,
  error,
  onNotify,
}) {
  const [copiedCode, setCopiedCode] = useState(false);
  const result = session?.result;

  async function handleCopyAnalyzedCode() {
    if (!session?.originalCode) return;

    try {
      const ok = await copyTextToClipboard(session.originalCode);
      if (ok) {
        setCopiedCode(true);
        onNotify?.('success', 'Analyzed code copied to clipboard.');
        window.setTimeout(() => setCopiedCode(false), 1800);
      }
    } catch {
      onNotify?.('error', 'Failed to copy code to clipboard.');
    }
  }

  return (
    <section className="panel" aria-label="AI code explanation">
      <div className="panel-header">
        <div className="panel-title-group">
          <h2 className="panel-title">AI Code Explanation</h2>
          {result?.model && <span className="optional-tag">{result.model}</span>}
        </div>
        {session?.originalCode && !loading && (
          <button
            type="button"
            className="btn-secondary"
            onClick={handleCopyAnalyzedCode}
          >
            {copiedCode ? 'Copied Code' : 'Copy Code'}
          </button>
        )}
      </div>

      {loading && (
        <div className="loading-box" role="status" aria-live="polite">
          <span className="spinner" aria-hidden="true" />
          <span>Explaining code with Gemini AI...</span>
        </div>
      )}

      {!loading && error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}

      {!loading && !error && !result && (
        <p className="panel-hint">
          Click <strong>Explain Code</strong> in the editor toolbar for a plain-language
          summary, functions/variables breakdown, and line-by-line walkthrough.
        </p>
      )}

      {!loading && !error && result && (
        <div className="result-sections">
          <div className="result-block">
            <h3 className="result-heading">Simple Summary</h3>
            <p className="result-text">{result.simpleSummary}</p>
          </div>

          <div className="result-block">
            <h3 className="result-heading">Program Logic</h3>
            <p className="result-text">{result.programLogic}</p>
          </div>

          <div className="result-block">
            <h3 className="result-heading">
              Functions &amp; Variables ({result.functionsAndVariables?.length ?? 0})
            </h3>
            {result.functionsAndVariables?.length ? (
              <ul className="line-issue-list">
                {result.functionsAndVariables.map((symbol, idx) => (
                  <li key={`${symbol.name}-${idx}`} className="line-issue-item">
                    <div className="line-issue-meta">
                      <code className="inline-snippet">{symbol.name}</code>
                      <span className="optional-tag">{symbol.kind}</span>
                    </div>
                    <p className="result-text">{symbol.role}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="result-muted">No functions or variables reported.</p>
            )}
          </div>

          <div className="result-block">
            <h3 className="result-heading">
              Line-by-Line Explanation ({result.lineByLine?.length ?? 0})
            </h3>
            {result.lineByLine?.length ? (
              <ul className="line-issue-list">
                {result.lineByLine.map((entry, idx) => (
                  <li key={`${entry.line}-${idx}`} className="line-issue-item">
                    <div className="line-issue-meta">
                      <span className="line-pill">Line {entry.line}</span>
                      {entry.code && (
                        <code className="inline-snippet">{entry.code}</code>
                      )}
                    </div>
                    <p className="result-text">{entry.explanation}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="result-muted">No line-by-line entries returned.</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
