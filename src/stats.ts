import { RATING_KEYS, type RatingKey, type Session } from './db';

export interface RatingAverages {
  n: number; // sessions considered
  avg: Partial<Record<RatingKey, number>>;
  count: Partial<Record<RatingKey, number>>; // how many sessions rated each key
  onsetMin?: number;
  peakMin?: number;
  durationMin?: number;
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : undefined);
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

/** Averages each rating over the sessions that have it; blanks are skipped, not counted as 0. */
export function averageRatings(sessions: Session[]): RatingAverages {
  const avg: RatingAverages['avg'] = {};
  const count: RatingAverages['count'] = {};
  for (const k of RATING_KEYS) {
    const vals = sessions.map((s) => s.ratings[k]).filter(isNum);
    if (vals.length) {
      avg[k] = mean(vals);
      count[k] = vals.length;
    }
  }
  const t = (k: 'onsetMin' | 'peakMin' | 'durationMin') => mean(sessions.map((s) => s[k]).filter(isNum));
  return {
    n: sessions.length,
    avg,
    count,
    onsetMin: t('onsetMin'),
    peakMin: t('peakMin'),
    durationMin: t('durationMin'),
  };
}

export const fmt1 = (x?: number) => (x === undefined ? '–' : x.toFixed(1));
