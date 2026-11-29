import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Radio } from 'lucide-react';
import App from './App';
import api from './services/api';
import { socket } from './services/socket';
import './auth.css';

export default function FactoryAccess() {
  const [account, setAccount] = useState(undefined);
  const [register, setRegister] = useState(location.hash === '#register');
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let current = true;
    api.get('/auth/session').then(({ data }) => {
      if (typeof data !== 'object' || !('email' in data)) throw Error();
      if (current) setAccount(data.email);
    }).catch(() => {
      if (current) {
        setAccount(undefined);
        setError('Factory sign-in is unavailable. Check the server connection and retry.');
      }
    });

    const change = () => {
      setShowPassword(false);
      setRegister(location.hash === '#register');
      setError('');
    };
    window.addEventListener('hashchange', change);
    return () => {
      current = false;
      window.removeEventListener('hashchange', change);
    };
  }, [retry]);

  useEffect(() => {
    if (!account) return;
    socket.connect();
    const id = api.interceptors.response.use(
      response => response,
      err => {
        if (err.response?.status === 401) {
          setAccount(null);
          setError('Session expired. Sign in again.');
        }
        return Promise.reject(err);
      }
    );
    return () => {
      api.interceptors.response.eject(id);
      socket.disconnect();
    };
  }, [account]);

  const toggleMode = (isReg) => {
    if (register === isReg) return;
    setError('');
    setShowPassword(false);
    location.hash = isReg ? '#register' : '#login';
    setRegister(isReg);
  };

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const { email, password, confirmation } = Object.fromEntries(new FormData(form));

    if (register && confirmation !== password) {
      setError('Passwords do not match. Enter the same password in both fields.');
      form.elements.confirmation?.focus();
      return;
    }

    const data = { email, password };
    setBusy(true);
    setError('');

    try {
      const result = await api.post(register ? '/auth/register' : '/auth/login', data);
      if (!result.data?.email) throw Error();
      history.replaceState(null, '', location.pathname);
      setRegister(false);
      setAccount(result.data.email);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not reach the factory server.');
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    try {
      await api.post('/auth/logout');
      setAccount(null);
      setError('');
    } catch {
      setError('Sign-out failed. Please retry.');
    }
  }

  if (account) {
    return <App key={account} account={account} onLogout={logout} sessionError={error} />;
  }

  return (
    <main className="access-screen">
      <div className="access-shell">
        <aside className="access-visual" aria-label="NexusFlow factory studio">
          <div className="access-visual-bg" aria-hidden="true" />
          <a className="access-brand" href="/">
            <Radio aria-hidden="true" />
            NexusFlow
          </a>
          <div className="access-caption">
            <span className="access-rule" />
            <p>
              Visual IoT<br />
              rule studio.
            </p>
          </div>
        </aside>

        <section className="access-pane">
          <a className="access-back" href="/">
            <ArrowLeft size={16} /> Home
          </a>
          <div className="access-panel">
            {account === undefined ? (
              <div className="access-checking-state">
                <h1>Factory access</h1>
                <p role="status">{error || 'Checking your session…'}</p>
                {error && (
                  <button
                    className="access-submit"
                    onClick={() => {
                      setError('');
                      setRetry(v => v + 1);
                    }}
                  >
                    <span>Retry connection</span>
                    <ArrowRight size={19} />
                  </button>
                )}
              </div>
            ) : (
              <>
                <nav
                  aria-label="Factory access"
                  className={`access-modes ${register ? 'is-register' : 'is-signin'}`}
                >
                  <span className="access-mode-indicator" aria-hidden="true" />
                  <a
                    href="#login"
                    role="tab"
                    aria-selected={!register}
                    aria-current={!register ? 'page' : undefined}
                    onClick={(e) => {
                      e.preventDefault();
                      toggleMode(false);
                    }}
                  >
                    Sign in
                  </a>
                  <a
                    href="#register"
                    role="tab"
                    aria-selected={register}
                    aria-current={register ? 'page' : undefined}
                    onClick={(e) => {
                      e.preventDefault();
                      toggleMode(true);
                    }}
                  >
                    Register
                  </a>
                </nav>

                <div className="access-heading-group" key={register ? 'register' : 'signin'}>
                  <h1>{register ? 'Create your factory.' : 'Welcome back.'}</h1>
                  <p>
                    {register
                      ? 'Create an account to start building in your own private factory.'
                      : 'Sign in to your NexusFlow workspace.'}
                  </p>
                </div>

                <form onSubmit={submit} className="access-form">
                  <label className="access-field">
                    <span>Email address</span>
                    <input
                      name="email"
                      type="email"
                      placeholder="you@company.com"
                      autoComplete="username"
                      maxLength={254}
                      required
                    />
                  </label>

                  <div className="access-field">
                    <label htmlFor="factory-password">Password</label>
                    <div className="access-password">
                      <input
                        id="factory-password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={register ? 'new-password' : 'current-password'}
                        placeholder={register ? 'Create a passphrase' : 'Enter your password'}
                        required
                        minLength={register ? 15 : 1}
                        maxLength={256}
                        aria-describedby={register ? 'password-note' : undefined}
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPassword(v => !v)}
                      >
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>

                    <div className={`access-note-collapsible ${register ? 'is-open' : ''}`}>
                      <small id="password-note">Use at least 15 characters.</small>
                    </div>
                  </div>

                  <div className={`access-field-collapsible ${register ? 'is-open' : ''}`}>
                    <div className="access-field-inner">
                      <label className="access-field">
                        <span>Confirm password</span>
                        <input
                          name="confirmation"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          placeholder="Repeat your password"
                          required={register}
                          maxLength={256}
                        />
                      </label>
                    </div>
                  </div>

                  {error && <p role="alert" className="access-error-banner">{error}</p>}

                  <button className="access-submit" disabled={busy}>
                    <span className="access-submit-label" key={register ? 'reg-btn' : 'sign-btn'}>
                      {busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
                    </span>
                    <ArrowRight size={19} className="access-submit-icon" />
                  </button>
                </form>
              </>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
