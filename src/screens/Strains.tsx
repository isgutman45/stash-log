import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { RATING_KEYS, RATING_LABELS, db, resolveStrainId, sessionsForStrain, trialMap, type Session } from '../db';
import { averageRatings, fmt1, type RatingAverages } from '../stats';
import { go } from '../router';
import { Bar, Empty, Header, Thumb } from '../components/ui';
import { SessionRow, useLookups } from './Home';

/** Rating averages for every strain, counting revealed blind sessions. */
export function useStrainStats() {
  return useLiveQuery(async () => {
    const [sessions, trials] = await Promise.all([db.sessions.toArray(), trialMap()]);
    const by = new Map<string, Session[]>();
    for (const s of sessions) {
      const id = resolveStrainId(s, trials);
      if (id) by.set(id, [...(by.get(id) ?? []), s]);
    }
    const out = new Map<string, RatingAverages>();
    for (const [id, list] of by) out.set(id, averageRatings(list));
    return out;
  }, []);
}

const SHORT: Record<string, string> = { energy: 'En', focus: 'Fo', body: 'Bo', mood: 'Mo', anxiety: 'Ax', sleepiness: 'Sl' };

export function StrainList() {
  const [show, setShow] = useState<'active' | 'finished' | 'all'>('active');
  const strains = useLiveQuery(() => db.strains.orderBy('name').toArray(), []);
  const stats = useStrainStats();
  const list = strains?.filter((s) => show === 'all' || s.status === show);

  return (
    <div className="page">
      <Header
        title="Strains"
        right={
          <button className="link" onClick={() => go('strain/new/edit')}>
            + Add
          </button>
        }
      />
      <div className="seg">
        {(['active', 'finished', 'all'] as const).map((k) => (
          <button key={k} className={show === k ? 'on' : ''} onClick={() => setShow(k)}>
            {k}
          </button>
        ))}
      </div>
      {list && list.length === 0 && <Empty>No strains here yet. Tap “+ Add”.</Empty>}
      <div className="list">
        {list?.map((s) => {
          const st = stats?.get(s.id);
          return (
            <button key={s.id} className="list-row strain-row" onClick={() => go(`strain/${s.id}`)}>
              <Thumb photoId={s.photoIds[0]} />
              <div className="grow">
                <div className="row-title">{s.name}</div>
                <div className="muted small">
                  {[s.labeledType, s.grower].filter(Boolean).join(' · ')}
                </div>
                <div className="mini-stats small">
                  {st ? (
                    <>
                      <span>{st.n} sess.</span>
                      {(['energy', 'focus', 'body', 'mood', 'anxiety', 'sleepiness'] as const).map((k) => (
                        <span key={k} title={RATING_LABELS[k].label}>
                          {SHORT[k]} {fmt1(st.avg[k])}
                        </span>
                      ))}
                    </>
                  ) : (
                    <span className="muted">no sessions yet</span>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
      <p className="muted small">En energy · Fo focus · Bo body · Mo mood · Ax anxiety · Sl sleepiness (averages, 1–5)</p>
    </div>
  );
}

function Claim({ label, v }: { label: string; v?: number }) {
  if (v === undefined) return null;
  return (
    <span className="claim-pill">
      {label} ~{v}%
    </span>
  );
}

export function StrainDetail({ id }: { id: string }) {
  const s = useLiveQuery(() => db.strains.get(id), [id]);
  const sessions = useLiveQuery(() => sessionsForStrain(id), [id]);
  const lookups = useLookups();
  if (!s) return <Header title="Strain" />;
  const avg = sessions ? averageRatings(sessions) : undefined;
  const c = s.claims;
  const hasClaims = [c.thc, c.thcv, c.cbd, c.cbdv, c.cbg].some((x) => x !== undefined) || c.other.length || c.terpenes.length || c.claimNotes;

  const rows: [string, string | undefined][] = [
    ['Also known as', s.aka.join(', ')],
    ['Grower / source', [s.grower, s.source].filter(Boolean).join(' · ')],
    ['Purchased', s.purchaseDate],
    ['Lineage', s.lineage],
    ['Type (as labeled)', s.labeledType],
    ['Batch / harvest', s.batchNotes],
    ['Aroma', s.aromaNotes],
    ['Appearance', s.appearanceNotes],
    ['Storage', s.storageNotes],
    ['Notes', s.notes],
  ];

  return (
    <div className="page">
      <Header
        title={s.name}
        left={
          <button className="link" onClick={() => go('strains')}>
            ‹ Strains
          </button>
        }
        right={
          <button className="link" onClick={() => go(`strain/${s.id}/edit`)}>
            Edit
          </button>
        }
      />
      {s.photoIds.length > 0 && (
        <div className="photo-strip">
          {s.photoIds.map((p) => (
            <Thumb key={p} photoId={p} className="strip-img" full />
          ))}
        </div>
      )}
      <div className="row gap">
        <span className={'badge' + (s.status === 'finished' ? '' : ' ok')}>{s.status}</span>
        <button className="btn small primary" onClick={() => go(`session/new?strain=${s.id}`)}>
          + Log session
        </button>
      </div>

      {hasClaims ? (
        <div className="card claims">
          <div className="claims-head">
            <strong>Grower / breeder claims</strong>
            <span className="badge warn">claimed, not tested</span>
          </div>
          <div className="row gap wrap">
            <Claim label="THC" v={c.thc} />
            <Claim label="THCV" v={c.thcv} />
            <Claim label="CBD" v={c.cbd} />
            <Claim label="CBDV" v={c.cbdv} />
            <Claim label="CBG" v={c.cbg} />
            {c.other.map((o) => (
              <Claim key={o.name} label={o.name} v={o.pct} />
            ))}
          </div>
          {c.terpenes.length > 0 && <div className="small">Terpenes: {c.terpenes.join(', ')}</div>}
          {c.claimNotes && <div className="small">{c.claimNotes}</div>}
          {c.claimSource && <div className="muted small">Source: {c.claimSource}</div>}
        </div>
      ) : null}

      <div className="card">
        <dl className="kv">
          {rows
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
        </dl>
      </div>

      {avg && avg.n > 0 && (
        <div className="card">
          <strong>Your averages</strong> <span className="muted small">({avg.n} session{avg.n === 1 ? '' : 's'})</span>
          {RATING_KEYS.map((k) => (
            <Bar key={k} label={RATING_LABELS[k].label} value={avg.avg[k]} sub={avg.count[k] ? `(n=${avg.count[k]})` : ''} />
          ))}
          <div className="muted small">
            Onset {fmt1(avg.onsetMin)} min · Peak {fmt1(avg.peakMin)} min · Duration {fmt1(avg.durationMin)} min
          </div>
        </div>
      )}

      <h2>Sessions</h2>
      {sessions && lookups && sessions.length ? (
        <div className="list">{sessions.map((x) => <SessionRow key={x.id} s={x} lookups={lookups} />)}</div>
      ) : (
        <Empty>No sessions with this strain yet.</Empty>
      )}
    </div>
  );
}
