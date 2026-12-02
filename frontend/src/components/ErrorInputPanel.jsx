export default function ErrorInputPanel({
  errorMessage,
  onErrorMessageChange,
  onClearError,
}) {
  return (
    <section className="panel" aria-label="Optional error message input">
      <div className="panel-header">
        <div className="panel-title-group">
          <h2 className="panel-title">Error / Stack Trace</h2>
          <span className="optional-tag">Optional</span>
        </div>

        <button
          type="button"
          className="btn-secondary"
          onClick={onClearError}
          disabled={!errorMessage}
        >
          Clear Error
        </button>
      </div>

      <p className="panel-hint">
        Paste any compiler error, runtime exception, or stack trace to provide context for
        debugging.
      </p>

      <label className="sr-only" htmlFor="error-trace-input">
        Optional error message or stack trace
      </label>
      <textarea
        id="error-trace-input"
        className="error-textarea"
        value={errorMessage}
        onChange={(e) => onErrorMessageChange(e.target.value)}
        placeholder={`Example:\nZeroDivisionError: division by zero\n  File "main.py", line 5, in calculate_average`}
        rows={6}
        spellCheck={false}
      />

      <div className="phase-note">
        Used in <strong>Debug</strong> mode to give Gemini AI your exact runtime error or
        compiler output.
      </div>
    </section>
  );
}
