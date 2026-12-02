import { useEffect, useState } from 'react';
import { DiffEditor } from '@monaco-editor/react';
import { LANGUAGE_MAP } from '../constants/languages.js';
import { defineCodeFixTheme } from '../utils/monacoTheme.js';
import { copyTextToClipboard } from '../utils/clipboard.js';

export function isValidCodeString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export const isValidCorrectedCode = isValidCodeString;

export default function DiffViewerPanel({
  session,
  currentEditorCode,
  modifiedCode,
  onApply,
  onRevertChanges,
  onNotify,
  title = 'Interactive Diff View',
  modifiedLabel = 'Gemini Corrected Code',
  applyLabel = 'Apply Fix',
  appliedLabel = 'Fix Applied',
  copyLabel = 'Copy Corrected Code',
  copiedLabel = 'Copied Fix',
  emptyMessage = 'Gemini did not return valid corrected code for this snippet. Your original code remains untouched.',
  copySuccessMessage = 'Corrected code copied to clipboard.',
}) {
  const [sideBySide, setSideBySide] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    function handleResize() {
      setSideBySide(window.innerWidth >= 768);
    }
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  if (!session) return null;

  const { originalCode, languageId, isApplied } = session;
  const langConfig = LANGUAGE_MAP[languageId] || LANGUAGE_MAP.python;
  const hasValidTarget = isValidCodeString(modifiedCode);
  const isAlreadyApplied = hasValidTarget && currentEditorCode === modifiedCode;
  const canRevert = isApplied || currentEditorCode !== originalCode;

  async function handleCopyModified() {
    if (!hasValidTarget) {
      onNotify?.('error', 'Target code is empty or invalid and cannot be copied.');
      return;
    }

    try {
      const ok = await copyTextToClipboard(modifiedCode);
      if (ok) {
        setCopied(true);
        onNotify?.('success', copySuccessMessage);
        window.setTimeout(() => setCopied(false), 1800);
      }
    } catch {
      onNotify?.('error', 'Failed to copy code to clipboard.');
    }
  }

  return (
    <section className="diff-card" aria-label={title}>
      <div className="diff-toolbar">
        <div className="diff-title-group">
          <h2 className="panel-title">{title}</h2>
          <span className="file-badge">{langConfig.fileName}</span>
          {isApplied && (
            <span className="result-badge badge-success">{appliedLabel}</span>
          )}
          {!hasValidTarget && (
            <span className="result-badge badge-warning">Unavailable</span>
          )}
        </div>

        <div className="diff-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setSideBySide((prev) => !prev)}
            title="Toggle side-by-side or inline diff view"
          >
            {sideBySide ? 'Inline Diff' : 'Side-by-Side'}
          </button>

          <button
            type="button"
            className="btn-secondary"
            onClick={handleCopyModified}
            disabled={!hasValidTarget}
          >
            {copied ? copiedLabel : copyLabel}
          </button>

          <button
            type="button"
            className="btn-secondary btn-danger-ghost"
            onClick={onRevertChanges}
            disabled={!canRevert}
          >
            Revert Changes
          </button>

          <button
            type="button"
            className="btn-primary"
            onClick={onApply}
            disabled={!hasValidTarget || isAlreadyApplied}
          >
            {isAlreadyApplied ? appliedLabel : applyLabel}
          </button>
        </div>
      </div>

      {!hasValidTarget ? (
        <div className="diff-invalid-box" role="alert">
          {emptyMessage}
        </div>
      ) : (
        <>
          <div className={`diff-pane-labels ${sideBySide ? '' : 'inline-mode'}`}>
            {sideBySide ? (
              <>
                <span className="diff-label-original">Original Code (Preserved)</span>
                <span className="diff-label-modified">{modifiedLabel}</span>
              </>
            ) : (
              <span className="diff-label-inline">
                Inline Diff · Original (Red) vs {modifiedLabel} (Green)
              </span>
            )}
          </div>

          <div className="monaco-diff-wrapper">
            <DiffEditor
              height="100%"
              language={langConfig.monacoId}
              original={originalCode}
              modified={modifiedCode}
              theme="codefix-dark"
              beforeMount={defineCodeFixTheme}
              keepCurrentOriginalModel
              keepCurrentModifiedModel
              loading={<div className="editor-loading">Loading Diff Viewer...</div>}
              options={{
                readOnly: true,
                originalEditable: false,
                renderSideBySide: sideBySide,
                useInlineViewWhenSpaceIsLimited: false,
                renderSideBySideInlineBreakpoint: 560,
                enableSplitViewResizing: true,
                renderIndicators: true,
                automaticLayout: true,
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                diffWordWrap: 'on',
                fontSize: 13.5,
                fontFamily:
                  "'JetBrains Mono', 'Fira Code', Consolas, 'Courier New', monospace",
                padding: { top: 12, bottom: 12 },
              }}
            />
          </div>
        </>
      )}
    </section>
  );
}
