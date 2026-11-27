import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import { AvoLogo } from './Icons';

const COMMON_PASSWORDS = [
  'password',
  'password1',
  '12345678',
  '123456789',
  'qwerty123',
  'letmein1',
  'admin123',
  'welcome1',
  'iloveyou',
  '11111111',
  'password123',
];

const RESERVED_NAMES = [
  'avo',
  'admin',
  'root',
  'support',
  'vesper',
  'moderator',
  'system',
  'null',
  'undefined',
  'anonymous',
  'administrator',
];

function ageOf(d: string): number {
  const b = new Date(d + 'T00:00:00');
  const n = new Date();
  if (isNaN(b.getTime())) return NaN;
  let a = n.getFullYear() - b.getFullYear();
  const m = n.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && n.getDate() < b.getDate())) a--;
  return a;
}

function missingPasswordRules(p: string): string[] {
  const m: string[] = [];
  if (p.length < 8) m.push('8+ characters');
  if (!/[a-z]/.test(p)) m.push('a lowercase letter');
  if (!/[A-Z]/.test(p)) m.push('an uppercase letter');
  if (!/\d/.test(p)) m.push('a number');
  if (!/[^A-Za-z0-9]/.test(p)) m.push('a symbol');
  return m;
}

function mapAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  const msg = err instanceof Error ? err.message : 'Authentication failed.';
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not enabled yet in Firebase Console (Authentication → Sign-in method → Email/Password). Use Continue with Google or enable Email/Password.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Wrong email or password.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with that email already exists. Log in instead.';
  }
  if (code === 'auth/invalid-email') {
    return 'Enter a valid email address.';
  }
  if (code === 'auth/weak-password') {
    return 'Choose a stronger password.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in popup was closed. Please try again.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Popup was blocked by your browser. Please allow popups and try again.';
  }
  return msg;
}

export function AuthModal({
  pendingUser,
  onVerified,
  onSignupMeta,
}: {
  pendingUser: User | null;
  onVerified: () => void;
  onSignupMeta: (meta: { username: string; dob: string }) => void;
}) {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [dob, setDob] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [terms, setTerms] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const maxDob = new Date().toISOString().slice(0, 10);
  const pwMissing = missingPasswordRules(password);

  function switchMode(next: 'in' | 'up') {
    setMode(next);
    setError('');
    setNotice('');
  }

  async function handleGoogleSignIn() {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleForgotPassword() {
    setError('');
    setNotice('');
    const targetEmail = email.trim().toLowerCase();
    if (!targetEmail || !/^[^\s@]{1,64}@[^\s@]+\.[a-z]{2,}$/i.test(targetEmail)) {
      setError('Enter your email above first to reset your password.');
      return;
    }
    setBusy(true);
    try {
      await sendPasswordResetEmail(auth, targetEmail);
      setNotice(`Password reset link sent to ${targetEmail}.`);
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');

    const cleanEmail = email.trim().toLowerCase();
    if (mode === 'up') {
      const cleanName = username.trim();
      const lowerName = cleanName.toLowerCase();
      if (
        !/^[A-Za-z0-9][A-Za-z0-9._-]{1,18}[A-Za-z0-9]$/.test(cleanName) ||
        /[._-]{2}/.test(cleanName)
      ) {
        setError(
          'Username: 3 to 20 characters, starts and ends with a letter or number, no repeated dots, dashes or underscores.'
        );
        return;
      }
      if (RESERVED_NAMES.includes(lowerName)) {
        setError('That username is reserved.');
        return;
      }
      if (cleanEmail.length > 254 || !/^[^\s@]{1,64}@[^\s@]+\.[a-z]{2,}$/i.test(cleanEmail)) {
        setError('Enter a valid email address.');
        return;
      }
      if (!dob) {
        setError('Enter your date of birth.');
        return;
      }
      const age = ageOf(dob);
      if (isNaN(age) || age < 0 || age > 120) {
        setError('Enter a valid date of birth.');
        return;
      }
      if (age < 13) {
        setError('You must be at least 13 to create an account.');
        return;
      }
      if (pwMissing.length > 0) {
        setError(`Password needs ${pwMissing.join(', ')}.`);
        return;
      }
      if (
        COMMON_PASSWORDS.includes(password.toLowerCase()) ||
        password.toLowerCase().includes(lowerName)
      ) {
        setError('Choose a password that is not common and does not contain your username.');
        return;
      }
      if (password !== confirmPw) {
        setError("Passwords don't match.");
        return;
      }
      if (!terms) {
        setError('Confirm that you are 13 or older and agree to the terms.');
        return;
      }

      setBusy(true);
      try {
        onSignupMeta({ username: cleanName, dob });
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        await updateProfile(cred.user, { displayName: cleanName });
        await sendEmailVerification(cred.user);
        setNotice(`Verification link sent to ${cleanEmail}.`);
      } catch (err) {
        setError(mapAuthError(err));
      } finally {
        setBusy(false);
      }
    } else {
      if (!cleanEmail || !/^[^\s@]{1,64}@[^\s@]+\.[a-z]{2,}$/i.test(cleanEmail)) {
        setError('Enter a valid email address.');
        return;
      }
      if (!password) {
        setError('Enter your password.');
        return;
      }

      setBusy(true);
      try {
        await signInWithEmailAndPassword(auth, cleanEmail, password);
      } catch (err) {
        setError(mapAuthError(err));
      } finally {
        setBusy(false);
      }
    }
  }

  // Email verification gate for newly created Email/Password accounts
  if (pendingUser) {
    return (
      <div id="auth" role="dialog" aria-modal="true" aria-label="Verify email">
        <div className="acard">
          <AvoLogo size={76} />
          <h1>Verify your email</h1>
          <p>
            We sent a verification link to <b>{pendingUser.email}</b>. Verify your email, then
            continue into AVO.
          </p>
          {notice && <div id="aOk">{notice}</div>}
          <div id="aE" role="alert">
            {error}
          </div>
          <button
            type="button"
            className="send"
            id="aGo"
            disabled={busy}
            onClick={async () => {
              setError('');
              setNotice('');
              setBusy(true);
              try {
                await pendingUser.reload();
                await pendingUser.getIdToken(true);
                if (pendingUser.emailVerified) {
                  onVerified();
                } else {
                  setError('Not verified yet. Open the link in your inbox, then click again.');
                }
              } catch (err) {
                setError(mapAuthError(err));
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? 'Checking...' : "I've verified my email"}
          </button>
          <button
            type="button"
            className="agoog"
            disabled={busy}
            onClick={async () => {
              setError('');
              setNotice('');
              setBusy(true);
              try {
                await sendEmailVerification(pendingUser);
                setNotice('Verification email resent.');
              } catch (err) {
                setError(mapAuthError(err));
              } finally {
                setBusy(false);
              }
            }}
          >
            Resend verification email
          </button>
          <button
            type="button"
            className="alink"
            style={{ alignSelf: 'center', marginTop: 4 }}
            onClick={() => signOut(auth)}
          >
            Back to Log In
          </button>
        </div>
      </div>
    );
  }

  return (
    <div id="auth" role="dialog" aria-modal="true" aria-label={mode === 'in' ? 'Log In' : 'Sign Up'}>
      <form className="acard" id="aF" onSubmit={handleSubmit} autoComplete="on" noValidate>
        <AvoLogo size={76} />
        <h1 id="aTi">{mode === 'in' ? 'Welcome back' : 'Create account'}</h1>
        <p>Stay sharp. Stay connected.</p>

        {mode === 'up' && (
          <div className="afld">
            <span className="fi" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="8" r="4" />
                <path d="M4 20a8 8 0 0 1 16 0" />
              </svg>
            </span>
            <input
              id="aU"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Username"
              autoComplete="username"
              aria-label="Username"
              maxLength={20}
              autoCapitalize="off"
              spellCheck={false}
            />
          </div>
        )}

        <div className="afld">
          <span className="fi" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="5" width="18" height="14" rx="3" />
              <path d="m3 7 9 6 9-6" />
            </svg>
          </span>
          <input
            id="aM"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            autoComplete="email"
            aria-label="Email"
            maxLength={254}
          />
        </div>

        {mode === 'up' && (
          <>
            <p style={{ fontSize: 12, textAlign: 'left', marginBottom: -6, paddingLeft: 4 }}>
              Date of birth (you must be 13 or older)
            </p>
            <input
              id="aB"
              type="date"
              value={dob}
              min="1900-01-01"
              max={maxDob}
              onChange={(e) => setDob(e.target.value)}
              aria-label="Date of birth"
              autoComplete="bday"
            />
          </>
        )}

        <div className="afld pw">
          <span className="fi" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="5" y="11" width="14" height="10" rx="2" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>
          </span>
          <input
            id="aP"
            type={showPw ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
            aria-label="Password"
          />
          <button
            type="button"
            id="aEye"
            aria-label="Show or hide password"
            onClick={() => setShowPw((s) => !s)}
          >
            <svg
              className="ic"
              viewBox="0 0 24 24"
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </button>
        </div>

        {mode === 'in' && (
          <div className="aright">
            <button
              type="button"
              className="alink"
              style={{ fontWeight: 500, fontSize: 12, color: '#9fb0d0' }}
              onClick={handleForgotPassword}
              disabled={busy}
            >
              Forgot Password?
            </button>
          </div>
        )}

        {mode === 'up' && (
          <>
            <div className="afld">
              <span className="fi" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="5" y="11" width="14" height="10" rx="2" />
                  <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                </svg>
              </span>
              <input
                id="aC"
                type={showPw ? 'text' : 'password'}
                value={confirmPw}
                onChange={(e) => setConfirmPw(e.target.value)}
                placeholder="Confirm password"
                autoComplete="new-password"
                aria-label="Confirm password"
              />
            </div>
            <div id="aH" style={{ fontSize: 11.5, color: '#9fb0d0', paddingLeft: 4 }}>
              {pwMissing.length
                ? `Needs: ${pwMissing.join(', ')}.`
                : 'Password strength is fine.'}
            </div>
            <label className="acheck">
              <input
                type="checkbox"
                id="aT"
                checked={terms}
                onChange={(e) => setTerms(e.target.checked)}
              />
              <span>I am 13 or older and agree to the terms of use.</span>
            </label>
          </>
        )}

        {notice && <div id="aOk">{notice}</div>}
        <div id="aE" role="alert">
          {error}
        </div>

        <button className="send" id="aGo" type="submit" disabled={busy}>
          {busy ? 'Please wait...' : mode === 'in' ? 'Log In' : 'Sign Up'}
        </button>

        <div className="adiv">or</div>

        <button
          type="button"
          className="agoog"
          onClick={handleGoogleSignIn}
          disabled={busy}
        >
          <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
            <path
              fill="currentColor"
              d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
            />
          </svg>
          Continue with Google
        </button>

        <p style={{ marginTop: 2 }}>
          {mode === 'in' ? "Don't have an account? " : 'Already have an account? '}
          <button
            type="button"
            className="alink"
            id="aSw"
            onClick={() => switchMode(mode === 'in' ? 'up' : 'in')}
          >
            {mode === 'in' ? 'Sign Up' : 'Log In'}
          </button>
        </p>
      </form>
    </div>
  );
}
