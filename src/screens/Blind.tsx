import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Session } from '../db';
import { createTrial, deleteTrial, revealTrial } from '../blind';
import { averageRatings } from '../stats';
import { fmtDate } from '../format';
import { go } from '../router';
import { Empty, Header } from '../components/ui';
import { CompareChart } from './Compare';
import { SessionRow, useLookups } from './Home';

export function BlindList() {
  const trials = useLiveQuery(() => db.blindTrials.orderBy('createdAt').reverse().toArray(), []);
  return (
    <div className="page">
      <Header
        title="Blind tests"
        left={
          <button className="link" onClick={() => go('more')}>
            ‹ More
          </button>
        }
        right={
          <button className="link" onClick={() => go('blind/new')}>
            + New
          </button>
        }
      />
      <div className="card small">
        <ol className="steps">
          <li>Pick 2–4 strains. The app assigns codes A–D at random.</li>
          <li>Hand your phone to a helper. They label the containers with the codes, then hide the screen.</li>
          <li>Log sessions by code (they appear at the top of the strain picker).</li>
          <li>When you're done, reveal and compare.</li>
        </ol>
      </div>
      {trials?.length ? (
        <div className="list">
          {trials.map((t) => (
            <button key={t.id} className="list-row" onClick={() => go(`blind/${t.id}`)}>
              <div className="grow">
                <div className="row-title">{t.name}</div>
                <div className="muted small">
                  {fmtDate(t.createdAt)} · {Object.keys(t.codes).length} strains
                </div>
              </div>
              <span className={'badge' + (t.revealedAt ? ' ok' : ' warn')}>{t.revealedAt ? 'revealed' : 'running'}</span>
            </button>
          ))}
        </div>
      ) : (
        <Empty>No blind tests yet.</Empty>
      )}
    </div>
  );
}

export function BlindNew() {
  const strains = useLiveQuery(() => db.strains.where('status').equals('active').sortBy('name'), []);
  const [picked, setPicked] = useState<string[]>([]);
  const [name, setName] = useState('');
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 4 ? p : [...p, id]));
  return (
    <div className="page with-footer">
      <Header
        title="New blind test"
        left={
          <button className="link" onClick={() => go('blind')}>
            Cancel
          </button>
        }
      />
      <div className="card">
        <label className="field">
          <span className="field-label">Name (optional)</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. THCV daytime test" />
        </label>
        <div className="field-label">Strains ({picked.length}/4)</div>
        <div className="chips">
          {strains?.map((s) => (
            <button key={s.id} className={'chip' + (picked.includes(s.id) ? ' on' : '')} onClick={() => toggle(s.id)}>
              {s.name}
            </button>
          ))}
        </div>
      </div>
      <footer className="footer">
        <button
          className="btn primary big"
          disabled={picked.length < 2}
          onClick={async () => {
            const t = await createTrial(picked, name.trim());
            go(`blind/${t.id}?label=1`);
          }}
        >
          Create codes
        </button>
      </footer>
    </div>
  );
}

export function BlindDetail({ id }: { id: string }) {
  const trial = useLiveQuery(() => db.blindTrials.get(id), [id]);
  const sessions = useLiveQuery(() => db.sessions.where('blindTrialId').equals(id).reverse().sortBy('startedAt'), [id]);
  const strains = useLiveQuery(() => db.strains.toArray().then((x) => new Map(x.map((s) => [s.id, s]))), []);
  const lookups = useLookups();
  const [showCodes, setShowCodes] = useState(location.hash.includes('label=1'));

  if (!trial || !sessions || !strains || !lookups) return <Header title="Blind test" />;
  const codes = Object.keys(trial.codes).sort();
  const byCode = (c: string): Session[] => sessions.filter((s) => s.blindCode === c);

  const series = codes.map((c) => {
    const a = averageRatings(byCode(c));
    const name = trial.revealedAt ? strains.get(trial.codes[c])?.name ?? '?' : '';
    return { key: c, label: trial.revealedAt ? `${c}: ${name}` : c, n: a.n, avg: a.avg, times: a };
  });

  return (
    <div className="page">
      <Header
        title={trial.name}
        left={
          <button className="link" onClick={() => go('blind')}>
            ‹ Blind
          </button>
        }
      />

      {showCodes && !trial.revealedAt ? (
        <div className="card helper">
          <strong>Helper: label the containers</strong>
          <p className="small muted">Then tap “Hide codes” and hand the phone back.</p>
          <div className="code-table">
            {codes.map((c) => (
              <div key={c} className="code-row">
                <span className="code-big">{c}</span>
                <span>{strains.get(trial.codes[c])?.name}</span>
              </div>
            ))}
          </div>
          <button className="btn primary big" onClick={() => setShowCodes(false)}>
            Hide codes
          </button>
        </div>
      ) : (
        !trial.revealedAt && (
          <div className="card">
            <p className="small">
              Codes: <strong>{codes.join(' · ')}</strong>. Strain names stay hidden until you reveal.
            </p>
            <div className="row gap wrap">
              <button className="btn primary" onClick={() => go(`session/new?trial=${trial.id}`)}>
                + Log a blind session
              </button>
              <button
                className="btn"
                onClick={() => {
                  if (confirm('Show the code → strain labels? (For your helper. Looking spoils the test.)')) setShowCodes(true);
                }}
              >
                Helper view
              </button>
              <button
                className="btn"
                onClick={async () => {
                  if (confirm('Reveal which strain is which? This ends the blind test.')) await revealTrial(trial.id);
                }}
              >
                Reveal
              </button>
            </div>
          </div>
        )
      )}

      {trial.revealedAt && (
        <div className="card">
          <strong>Revealed</strong>
          <div className="code-table">
            {codes.map((c) => (
              <div key={c} className="code-row">
                <span className="code-big">{c}</span>
                <span>
                  {strains.get(trial.codes[c])?.name} <span className="muted small">({byCode(c).length} sessions)</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {sessions.length > 0 && (
        <div className="card">
          <strong>{trial.revealedAt ? 'Results' : 'Results so far (by code)'}</strong>
          <CompareChart series={series} />
        </div>
      )}

      <h2>Sessions</h2>
      {sessions.length ? <div className="list">{sessions.map((s) => <SessionRow key={s.id} s={s} lookups={lookups} />)}</div> : <Empty>No sessions logged yet.</Empty>}

      <button
        className="link danger"
        onClick={async () => {
          if (confirm('Delete this blind test? Its sessions are kept but will no longer link to a strain.')) {
            await deleteTrial(trial.id);
            go('blind');
          }
        }}
      >
        Delete blind test
      </button>
    </div>
  );
}
