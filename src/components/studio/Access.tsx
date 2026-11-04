import { useState, type FormEvent } from 'react';
import { changePassword, getAccess, signEveryoneOut, timeAgo, useQuery, type Role } from '../../lib/shelf';
import { Confirm, type Toast } from './ui';

const CARDS: { id: Role; title: string; who: string; lands: string; can: string; warning: string }[] = [
  {
    id: 'viewer',
    title: 'Viewer password',
    who: 'For external teams we hand off to',
    lands: 'The library',
    can: 'Browse, download, flag',
    warning: 'Changing it signs every viewer out. Send the new one to the teams that need it.',
  },
  {
    id: 'studio',
    title: 'Studio password',
    who: 'For our team',
    lands: 'Icarus Studio, after asking for a name',
    can: 'Upload, edit brand categories, undo',
    warning: 'Changing it signs everyone out of Studio. Use it when someone leaves the team.',
  },
];

/** Two passwords, no accounts. */
export function AccessPage({ me, toast }: { me: string; toast: Toast }) {
  const q = useQuery(() => getAccess(), []);
  const [show, setShow] = useState<Record<string, boolean>>({});
  const [editing, setEditing] = useState<Role | null>(null);
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState<'change' | 'signout' | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!editing) return;
    setBusy(true);
    try {
      await changePassword(editing, next.trim());
      toast(`${editing === 'viewer' ? 'Viewer' : 'Studio'} password changed — everyone using the old one is signed out`);
      setEditing(null);
      setNext('');
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }

  return (
    <div className="spage">
      <header className="spage__head">
        <h1>Access</h1>
        <p>Two passwords, no accounts. Share the viewer password with teams you hand off to. Keep the studio password inside the team.</p>
      </header>

      <section className="acards" aria-label="Passwords">
        {CARDS.map((c) => {
          const data = q.data?.[c.id];
          const on = !!show[c.id];
          return (
            <div key={c.id} className="scard acard2">
              <div>
                <h2>{c.title}</h2>
                <span className="acard2__who">{c.who}</span>
              </div>
              <div className="secret">
                <span className={on ? '' : 'is-masked'}>{data ? (on ? data.password : '••••••••••') : '…'}</span>
                <button onClick={() => setShow((s) => ({ ...s, [c.id]: !on }))}>{on ? 'Hide' : 'Show'}</button>
                <button onClick={() => data && navigator.clipboard?.writeText(data.password).then(() => toast('Copied'))}>Copy</button>
              </div>
              <dl className="vspecs">
                <div>
                  <dt>Opens</dt>
                  <dd>{c.lands}</dd>
                </div>
                <div>
                  <dt>Can</dt>
                  <dd>{c.can}</dd>
                </div>
                <div>
                  <dt>Last changed</dt>
                  <dd>{data ? new Date(data.changedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '…'}</dd>
                </div>
              </dl>
              {editing === c.id ? (
                <form
                  className="acard2__form"
                  onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    setConfirm('change');
                  }}
                >
                  <label className="sfield">
                    <span>New password</span>
                    <input autoFocus value={next} onChange={(e) => setNext(e.target.value)} minLength={4} required autoComplete="off" />
                  </label>
                  <div className="choice__row">
                    <button className="sbtn sbtn--white" disabled={next.trim().length < 4}>
                      Save
                    </button>
                    <button type="button" className="sbtn" onClick={() => setEditing(null)}>
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  className="sbtn sbtn--lg"
                  onClick={() => {
                    setEditing(c.id);
                    setNext('');
                  }}
                >
                  Change password
                </button>
              )}
              <span className="acard2__warn">{c.warning}</span>
            </div>
          );
        })}
      </section>

      <section className="ssec" aria-labelledby="people-h">
        <div className="ssec__head">
          <div>
            <h2 id="people-h">Who’s been in Studio</h2>
            <span className="ssec__sub">Names people typed when they signed in. This is what History shows.</span>
          </div>
          <button className="sbtn sbtn--danger-line" onClick={() => setConfirm('signout')}>
            Sign everyone out
          </button>
        </div>
        <div className="people">
          {(q.data?.people ?? []).map((p) => (
            <div key={p.name} className="people__row">
              <span className="studio__avatar">{p.name[0]?.toUpperCase()}</span>
              <b>
                {p.name}
                {p.name === me && <small> (you)</small>}
              </b>
              <span>{p.name === me ? 'Now' : timeAgo(p.lastSeen)}</span>
            </div>
          ))}
        </div>
      </section>

      {confirm === 'change' && editing && (
        <Confirm
          title={`Change the ${editing} password?`}
          body={CARDS.find((c) => c.id === editing)!.warning}
          action="Change it"
          onCancel={() => setConfirm(null)}
          onConfirm={save}
        />
      )}
      {confirm === 'signout' && (
        <Confirm
          title="Sign everyone out?"
          body="Every viewer and everyone in Studio has to enter the password again. You stay signed in."
          action="Sign everyone out"
          onCancel={() => setConfirm(null)}
          onConfirm={async () => {
            setConfirm(null);
            try {
              await signEveryoneOut();
              toast('Everyone else is signed out');
            } catch (e) {
              toast((e as Error).message, true);
            }
          }}
        />
      )}
      {busy && <span className="sr-only">Saving…</span>}
    </div>
  );
}
