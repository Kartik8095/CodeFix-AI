export default function HeaderBar({
  loading,
  health,
  activeView,
  onNavigate,
  user,
  isAuthenticated,
  onLogout,
}) {
  const statusClass = loading ? '' : health ? 'online' : 'offline';
  const statusLabel = loading
    ? 'Checking API...'
    : health
      ? 'Backend Connected'
      : 'Backend Offline';

  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="brand">
          <div className="brand-mark">&lt;/&gt;</div>
          <span className="brand-name">CodeFix AI</span>
          <span className="brand-tag">AI Code Debugging Assistant</span>
        </div>

        <nav className="header-nav" aria-label="Primary navigation">
          <button
            type="button"
            className={`nav-btn ${activeView === 'workspace' ? 'active' : ''}`}
            onClick={() => onNavigate('workspace')}
          >
            Workspace
          </button>
          <button
            type="button"
            className={`nav-btn ${activeView === 'dashboard' ? 'active' : ''}`}
            onClick={() => onNavigate('dashboard')}
          >
            Dashboard
          </button>
        </nav>
      </div>

      <div className="topbar-right">
        <span className="phase-chip">Phase 7 · Docker Sandbox</span>
        <div className={`status-pill ${statusClass}`} role="status">
          <span className="status-dot" />
          <span>{statusLabel}</span>
        </div>

        {isAuthenticated ? (
          <div className="auth-header-controls">
            <span className="user-badge" title={user?.email}>
              {user?.name}
            </span>
            <button
              type="button"
              className="btn-secondary btn-danger-ghost"
              onClick={onLogout}
            >
              Logout
            </button>
          </div>
        ) : (
          <div className="auth-header-controls">
            <button
              type="button"
              className={`btn-secondary ${activeView === 'login' ? 'nav-active-outline' : ''}`}
              onClick={() => onNavigate('login')}
            >
              Login
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={() => onNavigate('register')}
            >
              Register
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
