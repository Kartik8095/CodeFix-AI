import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';

export default function LoginPage({
  onSuccess,
  onSwitchToRegister,
  onBackToWorkspace,
}) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Please enter both your email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const loggedInUser = await login({ email: email.trim(), password });
      onSuccess?.(loggedInUser);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-shell" aria-label="User login">
      <div className="auth-card">
        <div className="auth-header">
          <span className="phase-chip">Account Access</span>
          <h1>Sign in to CodeFix AI</h1>
          <p>
            Access your personal dashboard and saved debugging, explanation, and
            optimization history.
          </p>
        </div>

        {error && (
          <div className="error-box" role="alert">
            {error}
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <div className="form-field">
            <label htmlFor="login-email">Email Address</label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="developer@example.com"
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
            />
          </div>

          <button type="submit" className="btn-primary btn-full" disabled={submitting}>
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="auth-footer">
          <span>
            New to CodeFix AI?{' '}
            <button
              type="button"
              className="link-button"
              onClick={onSwitchToRegister}
            >
              Create an account
            </button>
          </span>
          <button
            type="button"
            className="link-button muted-link"
            onClick={onBackToWorkspace}
          >
            Back to Editor Workspace
          </button>
        </div>
      </div>
    </section>
  );
}
