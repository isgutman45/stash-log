import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { RATING_KEYS, RATING_LABELS, db } from '../db';
import { fmt1 } from '../stats';
import { Empty, Header } from '../components/ui';
import { useStrainStats } from './Strains';

export const SERIES_COLORS = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)'];

export interface CompareSeries {
  key: string;
  label: string;
  n: number;
  avg: Partial<Record<string, number>>;
  times?: { onsetMin?: number; peakMin?: number; durationMin?: number };
}

/** Grouped horizontal bars: one group per rating, one bar per series. */
export function CompareChart({ series }: { series: CompareSeries[] }) {
  return (
    <div className="compare">
      <div className="legend">
        {series.map((s, i) => (
          <span key={s.key}>
            <i style={{ background: SERIES_COLORS[i] }} /> {s.label} <span className="muted small">n={s.n}</span>
          </span>
        ))}
      </div>
      {RATING_KEYS.map((k) => (
        <div key={k} className="cmp-group">
          <div className="cmp-title">
            {RATING_LABELS[k].label} <span className="muted small">1 {RATING_LABELS[k].low} → 5 {RATING_LABELS[k].high}</span>
          </div>
          {series.map((s, i) => {
            const v = s.avg[k];
            return (
              <div key={s.key} className="cmp-row">
                <div className="bar-track">
                  <div className="bar-fill" style={{ width: v === undefined ? 0 : `${(v / 5) * 100}%`, background: SERIES_COLORS[i] }} />
                </div>
                <span className="cmp-val">{fmt1(v)}</span>
              </div>
            );
          })}
        </div>
      ))}
      {series.some((s) => s.times) && (
        <table className="times">
          <thead>
            <tr>
              <th />
              <th>Onset</th>
              <th>Peak</th>
              <th>Duration</th>
            </tr>
          </thead>
          <tbody>
            {series.map((s, i) => (
              <tr key={s.key}>
                <td>
                  <i className="dot" style={{ background: SERIES_COLORS[i] }} /> {s.label}
                </td>
                <td>{fmt1(s.times?.onsetMin)}</td>
                <td>{fmt1(s.times?.peakMin)}</td>
                <td>{fmt1(s.times?.durationMin)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="muted small">Averages over rated sessions only (minutes for times). Small n means noisy numbers.</p>
    </div>
  );
}

export function Compare() {
  const strains = useLiveQuery(() => db.strains.orderBy('name').toArray(), []);
  const stats = useStrainStats();
  const [picked, setPicked] = useState<string[]>([]);

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 4 ? p : [...p, id]));

  const series: CompareSeries[] = picked.map((id) => {
    const st = stats?.get(id);
    return {
      key: id,
      label: strains?.find((s) => s.id === id)?.name ?? '?',
      n: st?.n ?? 0,
      avg: st?.avg ?? {},
      times: st ? { onsetMin: st.onsetMin, peakMin: st.peakMin, durationMin: st.durationMin } : undefined,
    };
  });

  return (
    <div className="page">
      <Header title="Compare" />
      <p className="muted small">Pick up to 4 strains.</p>
      <div className="chips">
        {strains?.map((s) => {
          const i = picked.indexOf(s.id);
          return (
            <button key={s.id} className={'chip' + (i >= 0 ? ' on' : '')} style={i >= 0 ? { background: SERIES_COLORS[i], borderColor: SERIES_COLORS[i] } : undefined} onClick={() => toggle(s.id)}>
              {s.name} <span className="muted small">{stats?.get(s.id)?.n ?? 0}</span>
            </button>
          );
        })}
      </div>
      {picked.length === 0 ? <Empty>Choose strains above to compare their average ratings.</Empty> : <CompareChart series={series} />}
    </div>
  );
}
