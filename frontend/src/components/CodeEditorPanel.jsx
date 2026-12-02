import { useState } from 'react';
import Editor from '@monaco-editor/react';
import { SUPPORTED_LANGUAGES } from '../constants/languages.js';
import { copyTextToClipboard } from '../utils/clipboard.js';
import { defineCodeFixTheme } from '../utils/monacoTheme.js';

export default function CodeEditorPanel({
  language,
  code,
  isBusy,
  primaryActionLabel,
  primaryLoadingLabel,
  onLanguageChange,
  onCodeChange,
  onClear,
  onResetTemplate,
  onRunPrimaryAction,
}) {
  const [copied, setCopied] = useState(false);

  const lineCount = code ? code.split('\n').length : 0;
  const charCount = code.length;

  async function handleCopy() {
    if (!code) return;

    try {
      const ok = await copyTextToClipboard(code);
      if (ok) {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      }
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="editor-card" aria-label="Code editor workspace">
      <div className="editor-toolbar">
        <div className="editor-toolbar-left">
          <div className="lang-tabs" role="tablist" aria-label="Programming language">
            {SUPPORTED_LANGUAGES.map((item) => {
              const isActive = item.id === language.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`lang-tab ${isActive ? 'active' : ''}`}
                  onClick={() => onLanguageChange(item.id)}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <label className="sr-only" htmlFor="language-select">
            Programming Language
          </label>
          <select
            id="language-select"
            className="lang-select"
            value={language.id}
            onChange={(e) => onLanguageChange(e.target.value)}
          >
            {SUPPORTED_LANGUAGES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>

          <span className="file-badge">{language.fileName}</span>
        </div>

        <div className="editor-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={onResetTemplate}
            disabled={isBusy}
            title="Restore starter code template"
          >
            Template
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={handleCopy}
            disabled={!code}
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            type="button"
            className="btn-secondary btn-danger-ghost"
            onClick={onClear}
            disabled={!code || isBusy}
          >
            Clear
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={onRunPrimaryAction}
            disabled={!code.trim() || isBusy}
          >
            {isBusy ? primaryLoadingLabel : primaryActionLabel}
          </button>
        </div>
      </div>

      <div className="monaco-wrapper">
        <Editor
          height="100%"
          language={language.monacoId}
          value={code}
          theme="codefix-dark"
          beforeMount={defineCodeFixTheme}
          onChange={(value) => onCodeChange(value ?? '')}
          loading={<div className="editor-loading">Loading Monaco Editor...</div>}
          options={{
            fontSize: 14,
            fontFamily:
              "'JetBrains Mono', 'Fira Code', Consolas, 'Courier New', monospace",
            tabSize: language.tabSize,
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            automaticLayout: true,
            wordWrap: 'on',
            lineNumbers: 'on',
            renderLineHighlight: 'all',
            smoothScrolling: true,
            padding: { top: 14, bottom: 14 },
            bracketPairColorization: { enabled: true },
          }}
        />
      </div>

      <div className="editor-statusbar">
        <span>Language: {language.label}</span>
        <span>
          {lineCount} {lineCount === 1 ? 'line' : 'lines'} · {charCount} chars · UTF-8
        </span>
      </div>
    </section>
  );
}
