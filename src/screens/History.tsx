import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { METHODS, db, resolveStrainId } from '../db';
import { Empty, Header } from '../components/ui';
import { SessionRow, useLookups } from './Home';

export function History() {
  const lookups = useLookups();
  const all = useLiveQuery(() => db.sessions.orderBy('startedAt').reverse().toArray(), []);
  const [strain, setStrain] = useState('');
  const [method, setMethod] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [state, setState] = useState<'' | 'open' | 'blind'>('');

  if (!lookups || !all) return <Header title="History" />;

  const fromT = from ? new Date(from + 'T00:00').getTime() : -Infinity;
  const toT = to ? new Date(to + 'T23:59:59').getTime() : Infinity;
  const list = all.filter((s) => {
    if (strain === '_none' && resolveStrainId(s, lookups.trials)) return false;
    if (strain && strain !== '_none' && resolveStrainId(s, lookups.trials) !== strain) return false;
    if (method && s.method !== method) return false;
    if (s.startedAt < fromT || s.startedAt > toT) return false;
    if (state === 'open' && s.complete) return false;
    if (state === 'blind' && !s.blindTrialId) return false;
    return true;
  });
  const strains = [...lookups.strains.values()].sort((a, b) => a.name.localeCompare(b.name));
  const filtered = strain || method || from || to || state;

  return (
    <div className="page">
      <Header title="History" />
      <div className="filters">
        <select value={strain} onChange={(e) => setStrain(e.target.value)}>
          <option value="">All strains</option>
          {strains.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
          <option value="_none">No strain / unrevealed</option>
        </select>
        <select value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="">All methods</option>
          {METHODS.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
        <select value={state} onChange={(e) => setState(e.target.value as typeof state)}>
          <option value="">All sessions</option>
          <option value="open">Needs follow-up</option>
          <option value="blind">Blind only</option>
        </select>
        <div className="row gap">
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From" />
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To" />
        </div>
        {filtered && (
          <button
            className="link"
            onClick={() => {
              setStrain('');
              setMethod('');
              setFrom('');
              setTo('');
              setState('');
            }}
          >
            Clear filters
          </button>
        )}
      </div>
      <div className="muted small">{list.length} sessions</div>
      {list.length ? <div className="list">{list.map((s) => <SessionRow key={s.id} s={s} lookups={lookups} />)}</div> : <Empty>No sessions match.</Empty>}
    </div>
  );
}
