import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from './context/AuthContext.jsx';
import { apiRequest } from './utils/apiClient.js';
import HeaderBar from './components/HeaderBar.jsx';
import CodeEditorPanel from './components/CodeEditorPanel.jsx';
import DiffViewerPanel, {
  isValidCodeString,
} from './components/DiffViewerPanel.jsx';
import ErrorInputPanel from './components/ErrorInputPanel.jsx';
import DebugResultPanel from './components/DebugResultPanel.jsx';
import ExplainResultPanel from './components/ExplainResultPanel.jsx';
import OptimizeResultPanel from './components/OptimizeResultPanel.jsx';
import QualityAnalysisPanel from './components/QualityAnalysisPanel.jsx';
import ExecutionPanel from './components/ExecutionPanel.jsx';
import BackendStatusPanel from './components/BackendStatusPanel.jsx';
import LoginPage from './components/LoginPage.jsx';
import RegisterPage from './components/RegisterPage.jsx';
import DashboardPage from './components/DashboardPage.jsx';
import {
  LANGUAGE_MAP,
  createInitialCodeMap,
} from './constants/languages.js';

const MODE_LIST = [
  {
    id: 'debug',
    label: 'Debug',
    endpoint: '/api/debug',
    actionLabel: 'Debug Code',
    loadingLabel: 'Debugging...',
  },
  {
    id: 'explain',
    label: 'Explain',
    endpoint: '/api/explain',
    actionLabel: 'Explain Code',
    loadingLabel: 'Explaining...',
  },
  {
    id: 'optimize',
    label: 'Optimize',
    endpoint: '/api/optimize',
    actionLabel: 'Optimize Code',
    loadingLabel: 'Optimizing...',
  },
];

const MODE_MAP = Object.fromEntries(MODE_LIST.map((m) => [m.id, m]));

export default function App() {
  const { user, token, isAuthenticated, isAuthLoading, logout } = useAuth();

  const [activeView, setActiveView] = useState('workspace');
  const [health, setHealth] = useState(null);
  const [loadingHealth, setLoadingHealth] = useState(true);
  const [healthError, setHealthError] = useState('');

  const [selectedLanguageId, setSelectedLanguageId] = useState('python');
  const [codeByLanguage, setCodeByLanguage] = useState(createInitialCodeMap);
  const [errorMessage, setErrorMessage] = useState('');

  const [activeMode, setActiveMode] = useState('debug');
  const [sessions, setSessions] = useState({
    debug: null,
    explain: null,
    optimize: null,
  });
  const [loadingMode, setLoadingMode] = useState(null);
  const [modeErrors, setModeErrors] = useState({
    debug: '',
    explain: '',
    optimize: '',
  });

  const [qualityResult, setQualityResult] = useState(null);
  const [loadingQuality, setLoadingQuality] = useState(false);
  const [qualityError, setQualityError] = useState('');

  const [stdinValue, setStdinValue] = useState('');
  const [execRuns, setExecRuns] = useState({
    original: null,
    corrected: null,
    latest: 'original',
  });
  const [runningTarget, setRunningTarget] = useState(null);
  const [activeExecutionId, setActiveExecutionId] = useState(null);
  const [execError, setExecError] = useState('');
  const execPollRef = useRef(null);

  const [notification, setNotification] = useState(null);
  const notifyTimerRef = useRef(null);

  const showNotification = useCallback((type, message) => {
    if (notifyTimerRef.current) {
      window.clearTimeout(notifyTimerRef.current);
    }
    setNotification({ type, message });
    notifyTimerRef.current = window.setTimeout(() => {
      setNotification(null);
      notifyTimerRef.current = null;
    }, 4500);
  }, []);

  useEffect(() => {
    return () => {
      if (notifyTimerRef.current) {
        window.clearTimeout(notifyTimerRef.current);
      }
      if (execPollRef.current) {
        window.clearTimeout(execPollRef.current);
      }
    };
  }, []);

  const checkBackendHealth = useCallback(async () => {
    setLoadingHealth(true);
    setHealthError('');

    try {
      const data = await apiRequest('/api/health');
      setHealth(data);
    } catch (err) {
      setHealth(null);
      setHealthError(
        err instanceof Error ? err.message : 'Unable to reach backend API'
      );
    } finally {
      setLoadingHealth(false);
    }
  }, []);

  useEffect(() => {
    checkBackendHealth();
  }, [checkBackendHealth]);

  useEffect(() => {
    if (!isAuthLoading && !isAuthenticated && activeView === 'dashboard') {
      setActiveView('login');
    }
  }, [isAuthLoading, isAuthenticated, activeView]);

  const activeLanguage =
    LANGUAGE_MAP[selectedLanguageId] || LANGUAGE_MAP.python;
  const activeCode = codeByLanguage[activeLanguage.id] ?? '';
  const currentModeConfig = MODE_MAP[activeMode] || MODE_MAP.debug;

  function handleNavigate(nextView) {
    if (nextView === 'dashboard' && !isAuthenticated) {
      showNotification('error', 'Please sign in to access your dashboard.');
      setActiveView('login');
      return;
    }
    setActiveView(nextView);
  }

  function handleLogout() {
    if (execPollRef.current) {
      window.clearTimeout(execPollRef.current);
      execPollRef.current = null;
    }
    setRunningTarget(null);
    setActiveExecutionId(null);
    logout();
    setSessions({ debug: null, explain: null, optimize: null });
    setQualityResult(null);
    setQualityError('');
    setExecRuns({ original: null, corrected: null, latest: 'original' });
    setExecError('');
    setActiveView('workspace');
    showNotification('success', 'You have been signed out.');
  }

  function handleCodeChange(nextCode) {
    setCodeByLanguage((prev) => ({
      ...prev,
      [activeLanguage.id]: nextCode,
    }));
  }

  function handleClearCode() {
    setCodeByLanguage((prev) => ({
      ...prev,
      [activeLanguage.id]: '',
    }));
  }

  function handleResetTemplate() {
    setCodeByLanguage((prev) => ({
      ...prev,
      [activeLanguage.id]: activeLanguage.starterCode,
    }));
  }

  async function handleRunModeAction() {
    if (!activeCode.trim() || loadingMode) return;

    const modeId = currentModeConfig.id;
    const submittedCode = activeCode;
    const submittedLanguageId = activeLanguage.id;

    setLoadingMode(modeId);
    setModeErrors((prev) => ({ ...prev, [modeId]: '' }));
    setNotification(null);

    try {
      const payload = await apiRequest(currentModeConfig.endpoint, {
        method: 'POST',
        token: token || undefined,
        body: {
          code: submittedCode,
          language: submittedLanguageId,
          ...(modeId === 'debug' ? { errorMessage } : {}),
        },
      });

      setSessions((prev) => ({
        ...prev,
        [modeId]: {
          result: payload,
          originalCode: submittedCode,
          languageId: submittedLanguageId,
          isApplied: false,
        },
      }));

      if (payload.savedToHistory) {
        showNotification(
          'success',
          `${currentModeConfig.label} completed and saved to your MySQL history.`
        );
      }
    } catch (err) {
      if (err?.status === 401 && token) {
        logout();
      }
      setModeErrors((prev) => ({
        ...prev,
        [modeId]:
          err instanceof Error
            ? err.message
            : 'Failed to connect to the Gemini analysis service.',
      }));
    } finally {
      setLoadingMode(null);
    }
  }

  async function handleAnalyzeQuality() {
    if (!activeCode.trim() || loadingQuality) return;

    setLoadingQuality(true);
    setQualityError('');

    try {
      const payload = await apiRequest('/api/quality', {
        method: 'POST',
        token: token || undefined,
        body: {
          code: activeCode,
          language: activeLanguage.id,
        },
      });
      setQualityResult(payload);
    } catch (err) {
      setQualityError(
        err instanceof Error ? err.message : 'Failed to analyze code quality.'
      );
    } finally {
      setLoadingQuality(false);
    }
  }

  function handleApplySessionCode(modeId, fieldName, successMessage) {
    const session = sessions[modeId];
    if (!session) return;

    const nextCode = session.result?.[fieldName];
    if (!isValidCodeString(nextCode)) {
      showNotification(
        'error',
        'Cannot apply changes because the returned code is empty or invalid.'
      );
      return;
    }

    setSelectedLanguageId(session.languageId);
    setCodeByLanguage((prev) => ({
      ...prev,
      [session.languageId]: nextCode,
    }));
    setSessions((prev) => ({
      ...prev,
      [modeId]: prev[modeId] ? { ...prev[modeId], isApplied: true } : null,
    }));
    showNotification('success', successMessage);
  }

  function handleRevertSessionCode(modeId) {
    const session = sessions[modeId];
    if (!session) return;

    setSelectedLanguageId(session.languageId);
    setCodeByLanguage((prev) => ({
      ...prev,
      [session.languageId]: session.originalCode,
    }));
    setSessions((prev) => ({
      ...prev,
      [modeId]: prev[modeId] ? { ...prev[modeId], isApplied: false } : null,
    }));
    showNotification('success', 'Reverted editor back to the original code.');
  }

  function handleLoadHistoryItem(item) {
    if (!item) return;

    const targetLanguage = LANGUAGE_MAP[item.language] ? item.language : 'python';
    setSelectedLanguageId(targetLanguage);
    setCodeByLanguage((prev) => ({
      ...prev,
      [targetLanguage]: item.originalCode,
    }));
    setErrorMessage(item.errorMessage || '');

    if (MODE_MAP[item.actionType]) {
      setActiveMode(item.actionType);
      setSessions((prev) => ({
        ...prev,
        [item.actionType]: {
          result: item.result,
          originalCode: item.originalCode,
          languageId: targetLanguage,
          isApplied: false,
        },
      }));
    }

    setActiveView('workspace');
    showNotification('success', 'Loaded saved session into the editor.');
  }

  async function handleExecuteCode(sourceType) {
    if (runningTarget) return;

    if (!isAuthenticated || !token) {
      showNotification(
        'error',
        'Please sign in to execute code in the isolated Docker sandbox.'
      );
      return;
    }

    const isCorrected = sourceType === 'corrected';
    if (isCorrected && (!debugSession || debugSession.languageId !== activeLanguage.id)) {
      setExecError(
        'Switch back to the debugged language or debug the current language first before running corrected code.'
      );
      return;
    }

    const targetCode = isCorrected
      ? debugSession?.result?.correctedCode
      : activeCode;
    const targetLanguage = activeLanguage.id;

    if (!isValidCodeString(targetCode)) {
      setExecError(
        isCorrected
          ? 'No valid Gemini-corrected code is available to run.'
          : 'Please enter source code before running.'
      );
      return;
    }

    if (execPollRef.current) {
      window.clearTimeout(execPollRef.current);
      execPollRef.current = null;
    }

    setExecError('');
    setRunningTarget(sourceType);
    setActiveExecutionId(null);
    setExecRuns((prev) => ({
      ...prev,
      latest: sourceType,
      [sourceType]: {
        executionId: null,
        language: targetLanguage,
        sourceType,
        status: 'running',
        stdout: '',
        stderr: '',
        compileOutput: '',
        exitCode: null,
        executionTimeMs: null,
        memoryKb: null,
      },
    }));

    try {
      const started = await apiRequest('/api/execute', {
        method: 'POST',
        token,
        body: {
          code: targetCode,
          language: targetLanguage,
          stdin: stdinValue,
          sourceType,
          async: true,
        },
      });

      const executionId = started.executionId;
      setActiveExecutionId(executionId);

      const pollStatus = async () => {
        try {
          const latestData = await apiRequest(`/api/execute/${executionId}`, {
            token,
          });

          setExecRuns((prev) => ({
            ...prev,
            latest: sourceType,
            [sourceType]: latestData,
          }));

          if (latestData.status === 'running') {
            execPollRef.current = window.setTimeout(pollStatus, 250);
          } else {
            execPollRef.current = null;
            setRunningTarget(null);
            setActiveExecutionId(null);
          }
        } catch (pollErr) {
          execPollRef.current = null;
          setRunningTarget(null);
          setActiveExecutionId(null);
          if (pollErr?.status === 401) {
            logout();
          }
          setExecError(
            pollErr instanceof Error
              ? pollErr.message
              : 'Failed to retrieve execution status.'
          );
        }
      };

      execPollRef.current = window.setTimeout(pollStatus, 200);
    } catch (err) {
      setRunningTarget(null);
      setActiveExecutionId(null);
      if (err?.status === 401) {
        logout();
      }
      setExecRuns((prev) => ({
        ...prev,
        [sourceType]: null,
      }));
      setExecError(
        err instanceof Error ? err.message : 'Failed to start sandbox execution.'
      );
    }
  }

  async function handleStopExecution() {
    if (!activeExecutionId || !token) return;

    const targetId = activeExecutionId;
    const currentTarget = runningTarget;
    if (execPollRef.current) {
      window.clearTimeout(execPollRef.current);
      execPollRef.current = null;
    }

    try {
      const stopped = await apiRequest(`/api/execute/${targetId}/stop`, {
        method: 'POST',
        token,
      });

      setExecRuns((prev) => ({
        ...prev,
        [currentTarget || prev.latest]: {
          ...(prev[currentTarget || prev.latest] || {}),
          executionId: targetId,
          status: stopped.status || 'stopped',
          stderr:
            prev[currentTarget || prev.latest]?.stderr ||
            'Execution stopped by user.',
          exitCode: 137,
        },
      }));
      showNotification('success', 'Execution container stopped and cleaned up.');
    } catch (err) {
      setExecError(
        err instanceof Error ? err.message : 'Failed to stop execution.'
      );
    } finally {
      setRunningTarget(null);
      setActiveExecutionId(null);
    }
  }

  function handleClearExecutionOutput() {
    if (runningTarget) return;
    setExecRuns({ original: null, corrected: null, latest: 'original' });
    setExecError('');
  }

  const debugSession = sessions.debug;
  const explainSession = sessions.explain;
  const optimizeSession = sessions.optimize;

  const debugEditorCode = debugSession
    ? codeByLanguage[debugSession.languageId] ?? ''
    : '';
  const optimizeEditorCode = optimizeSession
    ? codeByLanguage[optimizeSession.languageId] ?? ''
    : '';

  return (
    <div className="app-shell">
      <HeaderBar
        loading={loadingHealth}
        health={health}
        activeView={activeView}
        onNavigate={handleNavigate}
        user={user}
        isAuthenticated={isAuthenticated}
        onLogout={handleLogout}
      />

      <main className="workspace-container">
        {notification && (
          <div
            className={`toast-banner ${
              notification.type === 'error' ? 'toast-error' : 'toast-success'
            }`}
            role="status"
            aria-live="polite"
          >
            <span>{notification.message}</span>
            <button
              type="button"
              className="toast-dismiss"
              onClick={() => setNotification(null)}
              aria-label="Dismiss notification"
            >
              ×
            </button>
          </div>
        )}

        {activeView === 'login' && (
          <LoginPage
            onSuccess={(loggedInUser) => {
              setActiveView('dashboard');
              showNotification('success', `Welcome back, ${loggedInUser.name}!`);
            }}
            onSwitchToRegister={() => setActiveView('register')}
            onBackToWorkspace={() => setActiveView('workspace')}
          />
        )}

        {activeView === 'register' && (
          <RegisterPage
            onSuccess={(createdUser) => {
              setActiveView('dashboard');
              showNotification(
                'success',
                `Account created. Welcome, ${createdUser.name}!`
              );
            }}
            onSwitchToLogin={() => setActiveView('login')}
            onBackToWorkspace={() => setActiveView('workspace')}
          />
        )}

        {activeView === 'dashboard' && isAuthenticated && (
          <DashboardPage
            onLoadHistoryItem={handleLoadHistoryItem}
            onOpenWorkspace={() => setActiveView('workspace')}
            onNotify={showNotification}
          />
        )}

        {activeView === 'workspace' && (
          <div className="workspace-grid">
            <div className="workspace-primary">
              <div className="workspace-mode-row">
                <div className="mode-bar" role="tablist" aria-label="AI assistant mode">
                  {MODE_LIST.map((mode) => {
                    const isSelected = activeMode === mode.id;
                    const hasResult = Boolean(sessions[mode.id]?.result);
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        className={`mode-tab ${isSelected ? 'active' : ''}`}
                        onClick={() => setActiveMode(mode.id)}
                      >
                        <span>{mode.label}</span>
                        {hasResult && <span className="mode-ready-dot" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>

                {!isAuthenticated && (
                  <span className="auth-hint-pill">
                    Sign in to save history to MySQL
                  </span>
                )}
              </div>

              <CodeEditorPanel
                language={activeLanguage}
                code={activeCode}
                isBusy={Boolean(loadingMode)}
                primaryActionLabel={currentModeConfig.actionLabel}
                primaryLoadingLabel={currentModeConfig.loadingLabel}
                onLanguageChange={setSelectedLanguageId}
                onCodeChange={handleCodeChange}
                onClear={handleClearCode}
                onResetTemplate={handleResetTemplate}
                onRunPrimaryAction={handleRunModeAction}
              />

              <ExecutionPanel
                language={activeLanguage}
                hasCode={Boolean(activeCode.trim())}
                hasCorrectedCode={Boolean(
                  debugSession &&
                    debugSession.languageId === activeLanguage.id &&
                    isValidCodeString(debugSession.result?.correctedCode)
                )}
                isAuthenticated={isAuthenticated}
                stdinValue={stdinValue}
                onStdinChange={setStdinValue}
                runs={execRuns}
                runningTarget={runningTarget}
                error={execError}
                onRunOriginal={() => handleExecuteCode('original')}
                onRunCorrected={() => handleExecuteCode('corrected')}
                onStopExecution={handleStopExecution}
                onClearOutput={handleClearExecutionOutput}
                onRequireLogin={() => setActiveView('login')}
              />

              {activeMode === 'debug' && (
                <>
                  {loadingMode !== 'debug' && !modeErrors.debug && debugSession && (
                    <DiffViewerPanel
                      session={debugSession}
                      currentEditorCode={debugEditorCode}
                      modifiedCode={debugSession.result?.correctedCode}
                      onApply={() =>
                        handleApplySessionCode(
                          'debug',
                          'correctedCode',
                          'Fix applied to the editor. Your original code is preserved and can be reverted anytime.'
                        )
                      }
                      onRevertChanges={() => handleRevertSessionCode('debug')}
                      onNotify={showNotification}
                    />
                  )}

                  <DebugResultPanel
                    result={debugSession?.result ?? null}
                    loading={loadingMode === 'debug'}
                    error={modeErrors.debug}
                    onNotify={showNotification}
                  />
                </>
              )}

              {activeMode === 'explain' && (
                <ExplainResultPanel
                  session={explainSession}
                  loading={loadingMode === 'explain'}
                  error={modeErrors.explain}
                  onNotify={showNotification}
                />
              )}

              {activeMode === 'optimize' && (
                <>
                  {loadingMode !== 'optimize' &&
                    !modeErrors.optimize &&
                    optimizeSession && (
                      <DiffViewerPanel
                        session={optimizeSession}
                        currentEditorCode={optimizeEditorCode}
                        modifiedCode={optimizeSession.result?.optimizedCode}
                        title="Optimization Diff View"
                        modifiedLabel="Gemini Optimized Code"
                        applyLabel="Apply Optimization"
                        appliedLabel="Optimization Applied"
                        copyLabel="Copy Optimized Code"
                        copiedLabel="Copied Code"
                        emptyMessage="Gemini did not return valid optimized code for this snippet. Your original code remains untouched."
                        copySuccessMessage="Optimized code copied to clipboard."
                        onApply={() =>
                          handleApplySessionCode(
                            'optimize',
                            'optimizedCode',
                            'Optimization applied to the editor. Original code is preserved and can be reverted anytime.'
                          )
                        }
                        onRevertChanges={() => handleRevertSessionCode('optimize')}
                        onNotify={showNotification}
                      />
                    )}

                  <OptimizeResultPanel
                    result={optimizeSession?.result ?? null}
                    loading={loadingMode === 'optimize'}
                    error={modeErrors.optimize}
                    onNotify={showNotification}
                  />
                </>
              )}
            </div>

            <aside className="workspace-sidebar">
              <ErrorInputPanel
                errorMessage={errorMessage}
                onErrorMessageChange={setErrorMessage}
                onClearError={() => setErrorMessage('')}
              />

              <QualityAnalysisPanel
                result={qualityResult}
                loading={loadingQuality}
                error={qualityError}
                hasCode={Boolean(activeCode.trim())}
                onAnalyzeQuality={handleAnalyzeQuality}
              />

              <BackendStatusPanel
                health={health}
                loading={loadingHealth}
                error={healthError}
                onRefresh={checkBackendHealth}
              />
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
