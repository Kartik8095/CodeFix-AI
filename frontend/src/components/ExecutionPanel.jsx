import { useState } from 'react';

const STATUS_META = {
  running: { label: 'Running', cls: 'badge-info' },
  success: { label: 'Success', cls: 'badge-success' },
  compilation_error: { label: 'Failed (Compilation Error)', cls: 'badge-danger' },
  runtime_error: { label: 'Failed (Runtime Error)', cls: 'badge-danger' },
  failed: { label: 'Failed', cls: 'badge-danger' },
  timeout: { label: 'Timeout', cls: 'badge-warning' },
  stopped: { label: 'Stopped', cls: 'badge-warning' },
};

function formatMemory(memoryKb) {
  if (!Number.isFinite(memoryKb) || memoryKb <= 0) return '—';
  if (memoryKb >= 1024) {
    return `${(memoryKb / 1024).toFixed(1)} MB`;
  }
  return `${memoryKb} KB`;
}

function RunOutputCard({ run }) {
  if (!run) {
    return (
      <p className="panel-hint">
        No execution output recorded for this target yet.
      </p>
    );
  }

  const meta = STATUS_META[run.status] || { label: run.status, cls: 'badge-info' };

  return (
    <div className="exec-result-card">
      <div className="exec-meta-bar">
        <span className={`result-badge ${meta.cls}`}>{meta.label}</span>
        <span className="exec-metric">
          Exit Code: <strong>{run.exitCode ?? '—'}</strong>
        </span>
        <span className="exec-metric">
          Time:{' '}
          <strong>
            {run.executionTimeMs !== null && run.executionTimeMs !== undefined
              ? `${run.executionTimeMs} ms`
              : '—'}
          </strong>
        </span>
        <span className="exec-metric">
          Memory: <strong>{formatMemory(run.memoryKb)}</strong>
        </span>
      </div>

      {run.status === 'running' && (
        <div className="loading-box" role="status" aria-live="polite">
          <span className="spinner" aria-hidden="true" />
          <span>Executing inside isolated Docker container...</span>
        </div>
      )}

      {run.compileOutput && (
        <div className="result-block">
          <h4 className="result-heading exec-heading-error">Compilation Error</h4>
          <pre className="terminal-box terminal-error">
            <code>{run.compileOutput}</code>
          </pre>
        </div>
      )}

      <div className="result-block">
        <h4 className="result-heading">Standard Output (stdout)</h4>
        <pre className="terminal-box">
          <code>{run.stdout || (run.status === 'running' ? '' : '(no stdout)')}</code>
        </pre>
      </div>

      {run.stderr && (
        <div className="result-block">
          <h4 className="result-heading exec-heading-error">
            {run.status === 'timeout' ? 'Timeout / Runtime Error' : 'Runtime Error (stderr)'}
          </h4>
          <pre className="terminal-box terminal-error">
            <code>{run.stderr}</code>
          </pre>
        </div>
      )}
    </div>
  );
}

export default function ExecutionPanel({
  language,
  hasCode,
  hasCorrectedCode,
  isAuthenticated,
  stdinValue,
  onStdinChange,
  runs,
  runningTarget,
  error,
  onRunOriginal,
  onRunCorrected,
  onStopExecution,
  onClearOutput,
  onRequireLogin,
}) {
  const [viewTab, setViewTab] = useState('latest');
  const isRunning = Boolean(runningTarget);

  const originalRun = runs.original;
  const correctedRun = runs.corrected;
  const latestRun =
    runningTarget === 'corrected'
      ? correctedRun
      : runningTarget === 'original'
        ? originalRun
        : runs.latest === 'corrected'
          ? correctedRun || originalRun
          : originalRun || correctedRun;

  const hasAnyRun = Boolean(originalRun || correctedRun);

  return (
    <section className="panel exec-panel" aria-label="Secure Docker code execution">
      <div className="panel-header exec-header">
        <div className="panel-title-group">
          <h2 className="panel-title">Sandbox Code Execution</h2>
          <span className="optional-tag">{language.label}</span>
          <span className="optional-tag">Isolated Docker · No Network</span>
        </div>

        <div className="exec-toolbar-actions">
          <button
            type="button"
            className="btn-primary"
            onClick={onRunOriginal}
            disabled={!hasCode || isRunning}
          >
            {runningTarget === 'original' ? 'Running...' : 'Run Code'}
          </button>

          <button
            type="button"
            className="btn-secondary"
            onClick={onRunCorrected}
            disabled={!hasCorrectedCode || isRunning}
            title="Run Gemini-corrected code without overwriting your editor"
          >
            {runningTarget === 'corrected' ? 'Running Fix...' : 'Run Corrected Code'}
          </button>

          <button
            type="button"
            className="btn-secondary btn-danger-ghost"
            onClick={onStopExecution}
            disabled={!isRunning}
          >
            Stop Execution
          </button>

          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setViewTab('latest');
              onClearOutput();
            }}
            disabled={isRunning || (!hasAnyRun && !error)}
          >
            Clear Output
          </button>
        </div>
      </div>

      {!isAuthenticated && (
        <div className="phase-note exec-auth-notice">
          <span>
            Code execution is protected. Sign in to run programs in the isolated Docker
            sandbox.
          </span>
          <button type="button" className="btn-secondary" onClick={onRequireLogin}>
            Sign In
          </button>
        </div>
      )}

      <div className="exec-stdin-block">
        <label className="result-heading" htmlFor="sandbox-stdin-input">
          Standard Input (stdin) · Optional (Max 10 KB)
        </label>
        <textarea
          id="sandbox-stdin-input"
          className="error-textarea exec-stdin-textarea"
          value={stdinValue}
          onChange={(e) => onStdinChange(e.target.value)}
          placeholder="Enter program input lines here (e.g. 5 10)..."
          rows={3}
          spellCheck={false}
          disabled={isRunning}
        />
      </div>

      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}

      {hasAnyRun && (
        <div className="exec-view-tabs" role="tablist" aria-label="Execution output views">
          <button
            type="button"
            role="tab"
            aria-selected={viewTab === 'latest'}
            className={`lang-tab ${viewTab === 'latest' ? 'active' : ''}`}
            onClick={() => setViewTab('latest')}
          >
            Latest Output
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewTab === 'original'}
            className={`lang-tab ${viewTab === 'original' ? 'active' : ''}`}
            onClick={() => setViewTab('original')}
            disabled={!originalRun}
          >
            Original Run
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewTab === 'corrected'}
            className={`lang-tab ${viewTab === 'corrected' ? 'active' : ''}`}
            onClick={() => setViewTab('corrected')}
            disabled={!correctedRun}
          >
            Corrected Run
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewTab === 'compare'}
            className={`lang-tab ${viewTab === 'compare' ? 'active' : ''}`}
            onClick={() => setViewTab('compare')}
            disabled={!originalRun || !correctedRun}
          >
            Compare Runs
          </button>
        </div>
      )}

      {!hasAnyRun && !error && (
        <p className="panel-hint">
          Click <strong>Run Code</strong> to execute the editor program in an isolated,
          network-disabled Docker container, or run Gemini&apos;s corrected code after
          debugging to compare results.
        </p>
      )}

      {hasAnyRun && viewTab === 'latest' && <RunOutputCard run={latestRun} />}
      {hasAnyRun && viewTab === 'original' && <RunOutputCard run={originalRun} />}
      {hasAnyRun && viewTab === 'corrected' && <RunOutputCard run={correctedRun} />}

      {hasAnyRun && viewTab === 'compare' && (
        <div className="exec-compare-grid">
          <div className="exec-compare-col">
            <h3 className="result-heading">Original Code Run</h3>
            <RunOutputCard run={originalRun} />
          </div>
          <div className="exec-compare-col">
            <h3 className="result-heading">Gemini-Corrected Code Run</h3>
            <RunOutputCard run={correctedRun} />
          </div>
        </div>
      )}
    </section>
  );
}
