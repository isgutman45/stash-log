import type { BlindTrial, Session, Strain } from './db';
import { resolveStrainId } from './db';

export const fmtDateTime = (t: number) =>
  new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export const fmtDate = (t: number) => new Date(t).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });

export const AMOUNT_LABELS = { hits: 'hits', bowls: 'bowls', jointFraction: 'of a joint', other: 'other' } as const;

export function amountText(s: Session) {
  const v = s.amount.value;
  if (v === undefined) return '';
  if (s.amount.unit === 'jointFraction') return `${v} joint`;
  return `${v} ${AMOUNT_LABELS[s.amount.unit]}`;
}

/** Display name for a session's strain; blind codes stay hidden until reveal. */
export function sessionStrainLabel(s: Session, strains: Map<string, Strain>, trials: Map<string, BlindTrial>) {
  const id = resolveStrainId(s, trials);
  const name = id ? strains.get(id)?.name ?? '(deleted strain)' : undefined;
  if (s.blindCode) {
    return name ? `${name} (blind ${s.blindCode})` : `Blind ${s.blindCode}`;
  }
  return name ?? 'No strain';
}

/** For <input type="datetime-local"> */
export function toLocalInput(t: number) {
  const d = new Date(t);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export const today = () => new Date().toISOString().slice(0, 10);
