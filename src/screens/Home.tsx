import { useLiveQuery } from 'dexie-react-hooks';
import { db, getMeta, trialMap, type Session } from '../db';
import { amountText, fmtDate, fmtDateTime, sessionStrainLabel } from '../format';
import { go } from '../router';
import { Empty, Header } from '../components/ui';

const MONTH = 30 * 24 * 3600 * 1000;

export function useLookups() {
  return useLiveQuery(async () => {
    const [strains, trials] = await Promise.all([db.strains.toArray(), trialMap()]);
    return { strains: new Map(strains.map((s) => [s.id, s])), trials };
  }, []);
}

export function SessionRow({ s, lookups }: { s: Session; lookups: NonNullable<ReturnType<typeof useLookups>> }) {
  return (
    <button className="list-row" onClick={() => go(`session/${s.id}`)}>
      <div className="grow">
        <div className="row-title">{sessionStrainLabel(s, lookups.strains, lookups.trials)}</div>
        <div className="muted small">
          {fmtDateTime(s.startedAt)} · {s.method}
          {amountText(s) && ` · ${amountText(s)}`}
        </div>
      </div>
      {!s.complete ? <span className="badge warn">finish</span> : <span className="chev">›</span>}
    </button>
  );
}

export function BackupBanner() {
  const info = useLiveQuery(async () => {
    const [last, snooze, count] = await Promise.all([getMeta<number>('lastBackupAt'), getMeta<number>('reminderSnoozedUntil'), db.sessions.count()]);
    return { last, snooze, count };
  }, []);
  if (!info) return null;
  const now = Date.now();
  const due = info.count > 0 && (!info.last || now - info.last > MONTH) && (!info.snooze || now > info.snooze);
  if (!due) return null;
  return (
    <div className="banner">
      <div>
        <strong>Time for a backup.</strong>{' '}
        {info.last ? `Last backup ${fmtDate(info.last)}.` : 'You have never backed up.'} Clearing browser data deletes everything.
      </div>
      <div className="row gap">
        <button className="btn small primary" onClick={() => go('data')}>
          Back up
        </button>
        <button className="btn small" onClick={() => db.meta.put({ key: 'reminderSnoozedUntil', value: now + 7 * 24 * 3600 * 1000 })}>
          In a week
        </button>
      </div>
    </div>
  );
}

export function Home() {
  const lookups = useLookups();
  const open = useLiveQuery(() => db.sessions.where('complete').equals(0).reverse().sortBy('startedAt'), []);
  const recent = useLiveQuery(() => db.sessions.where('complete').equals(1).reverse().sortBy('startedAt').then((x) => x.slice(0, 5)), []);

  return (
    <div className="page">
      <Header title="Stash Log" />
      <BackupBanner />
      <button className="btn primary huge" onClick={() => go('session/new')}>
        + Start session
      </button>

      <h2>Needs follow-up</h2>
      {lookups && open && open.length > 0 ? (
        <div className="list">{open.map((s) => <SessionRow key={s.id} s={s} lookups={lookups} />)}</div>
      ) : (
        <Empty>Nothing waiting. Sessions you save stay here until you mark them done.</Empty>
      )}

      {lookups && recent && recent.length > 0 && (
        <>
          <h2>Recent</h2>
          <div className="list">{recent.map((s) => <SessionRow key={s.id} s={s} lookups={lookups} />)}</div>
        </>
      )}
    </div>
  );
}
