import { useState, type FormEvent } from 'react';
import { FootFilled } from '@mingcute/react/core-filled';
import { PRODUCTS } from '../lib/products';
import { getAuthor, saveAuthor } from '../lib/flags';
import { setSession, signIn, signOut } from '../lib/shelf';
import { ProductTile } from './ProductTile';

/**
 * The door to Icarus: one password field, two passwords. The viewer password
 * opens the library; the studio password asks for a name (what History
 * shows next to each change), then opens Studio.
 */
export function SignIn({ needStudio = false }: { needStudio?: boolean }) {
  const [step, setStep] = useState<'password' | 'name'>('password');
  const [password, setPassword] = useState('');
  const [name, setName] = useState(getAuthor);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submitPassword(e: FormEvent) {
    e.preventDefault();
    if (!password.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const r = await signIn(password);
      if (r.needName) setStep('name');
      else {
        // a viewer who came for Studio lands in the library instead
        if (needStudio && r.role !== 'studio') location.hash = '#/';
        setSession({ role: r.role, name: r.name });
      }
    } catch (err) {
      setError((err as Error).message.includes('match') ? 'That password doesn’t match. Check with the team that shared it.' : (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function submitName(e: FormEvent) {
    e.preventDefault();
    const who = name.trim();
    if (!who) return;
    setBusy(true);
    try {
      const r = await signIn(password, who);
      saveAuthor(who);
      if (!location.hash.startsWith('#/admin')) location.hash = '#/admin';
      setSession({ role: r.role, name: r.name });
    } catch (err) {
      setError((err as Error).message);
      setStep('password');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="signin">
      <div className="signin__head">
        <h1>Icarus</h1>
        <p>Assets, templates and resources for Rise, Hisa and Assetbase.</p>
      </div>

      <div className="signin__slab">
        {step === 'password' ? (
          <form className="signin__card" onSubmit={submitPassword}>
            {needStudio && (
              <p className="signin__note">
                Studio needs the studio password.{' '}
                <button type="button" onClick={() => signOut()}>
                  Sign out
                </button>
              </p>
            )}
            <label className="sfield">
              <span>Password</span>
              <input
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError(null);
                }}
                autoComplete="current-password"
                autoFocus
                className={error ? 'is-bad' : ''}
                aria-invalid={!!error}
              />
            </label>
            {error && (
              <span role="alert" className="signin__error">
                {error}
              </span>
            )}
            <button className="sbtn sbtn--white sbtn--lg" disabled={busy}>
              {busy ? 'Checking…' : 'Continue'}
            </button>
            <p className="signin__hint">One password opens the library. The team’s password opens Studio, where assets are uploaded.</p>
          </form>
        ) : (
          <form className="signin__card" onSubmit={submitName}>
            <div className="signin__welcome">
              <b>Welcome to Studio</b>
              <span>What should we call you? Your name shows next to your changes in History.</span>
            </div>
            <label className="sfield">
              <span>Your name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" autoFocus required />
            </label>
            <button className="sbtn sbtn--white sbtn--lg" disabled={busy || !name.trim()}>
              Enter Studio
            </button>
            <button
              type="button"
              className="signin__back"
              onClick={() => {
                setStep('password');
                setPassword('');
              }}
            >
              Use a different password
            </button>
          </form>
        )}
      </div>

      <div className="signin__tiles" aria-hidden="true">
        {PRODUCTS.map((p) => (
          <ProductTile key={p.id} product={p.id} size={34} />
        ))}
      </div>

      <p className="signin__foot">
        <FootFilled size={18} />
        Your stop point for all assets across our product ecosystem
      </p>
    </div>
  );
}
