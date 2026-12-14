import Dexie, { type Table } from 'dexie';

export type StrainStatus = 'active' | 'finished';

export interface Claims {
  thc?: number;
  thcv?: number;
  cbd?: number;
  cbdv?: number;
  cbg?: number;
  other: { name: string; pct?: number }[];
  terpenes: string[];
  claimSource: string;
  claimNotes: string;
}

export interface Strain {
  id: string;
  name: string;
  aka: string[];
  grower: string;
  source: string;
  purchaseDate?: string; // YYYY-MM or YYYY-MM-DD
  batchNotes: string;
  lineage: string;
  labeledType: string;
  claims: Claims;
  aromaNotes: string;
  appearanceNotes: string;
  storageNotes: string;
  status: StrainStatus;
  notes: string;
  photoIds: string[];
  createdAt: number;
  updatedAt: number;
}

export const METHODS = ['bong', 'joint', 'vape', 'pipe', 'other'] as const;
export type Method = (typeof METHODS)[number];

export const AMOUNT_UNITS = ['hits', 'bowls', 'jointFraction', 'other'] as const;
export type AmountUnit = (typeof AMOUNT_UNITS)[number];

export const RATING_KEYS = [
  'energy',
  'focus',
  'body',
  'anxiety',
  'appetite',
  'sleepiness',
  'mood',
  'clarity',
] as const;
export type RatingKey = (typeof RATING_KEYS)[number];
export type Ratings = Partial<Record<RatingKey, number>>;

export const RATING_LABELS: Record<RatingKey, { label: string; low: string; high: string }> = {
  energy: { label: 'Energy', low: 'low', high: 'high' },
  focus: { label: 'Focus', low: 'scattered', high: 'sharp' },
  body: { label: 'Body relaxation', low: 'none', high: 'deep' },
  anxiety: { label: 'Anxiety', low: 'calm', high: 'anxious' },
  appetite: { label: 'Appetite', low: 'none', high: 'strong' },
  sleepiness: { label: 'Sleepiness', low: 'alert', high: 'drowsy' },
  mood: { label: 'Mood', low: 'low', high: 'great' },
  clarity: { label: 'Clean vs. foggy', low: 'foggy', high: 'clean' },
};

export const SUBSTANCE_CHIPS = ['none', 'caffeine', 'alcohol', 'nicotine', 'medication'];
export const SIDE_EFFECT_CHIPS = ['dry mouth', 'dry eyes', 'racy', 'headache', 'couch-lock', 'other'];
export const USE_AGAIN_CHIPS = [
  'daytime work',
  'social',
  'creative',
  'music',
  'wind-down',
  'sleep',
  'no',
];

export interface Session {
  id: string;
  startedAt: number;
  strainId?: string;
  blindTrialId?: string;
  blindCode?: string;
  method: Method;
  device: string;
  amount: { unit: AmountUnit; value?: number };
  place?: 'home' | 'out';
  company?: 'alone' | 'social';
  intention: string;
  sleepHours?: number;
  sleepQuality?: number;
  food?: 'empty' | 'light' | 'full';
  substances: string[];
  substancesNotes: string;
  moodBefore?: number;
  onsetMin?: number;
  peakMin?: number;
  durationMin?: number;
  ratings: Ratings;
  sideEffects: string[];
  sideEffectsOther: string;
  useAgainFor: string[];
  aromaTaste: string;
  notes: string;
  photoIds: string[];
  complete: 0 | 1; // number so it can be indexed
  updatedAt: number;
}

export interface Photo {
  id: string;
  ownerType: 'strain' | 'session';
  ownerId: string;
  blob: Blob;
  thumb: Blob;
  w: number;
  h: number;
  createdAt: number;
}

export interface BlindTrial {
  id: string;
  name: string;
  createdAt: number;
  strainIds: string[];
  codes: Record<string, string>; // code letter -> strainId
  revealedAt?: number;
}

export interface Meta {
  key: string;
  value: unknown;
}

export class StashDB extends Dexie {
  strains!: Table<Strain, string>;
  sessions!: Table<Session, string>;
  photos!: Table<Photo, string>;
  blindTrials!: Table<BlindTrial, string>;
  meta!: Table<Meta, string>;

  constructor(name = 'stash-log') {
    super(name);
    this.version(1).stores({
      strains: 'id, name, status, updatedAt',
      sessions: 'id, startedAt, strainId, blindTrialId, method, complete',
      photos: 'id, [ownerType+ownerId]',
      blindTrials: 'id, createdAt',
      meta: 'key',
    });
  }
}

export let db = new StashDB();

/** For tests: point the module at a fresh database. */
export function useDatabase(next: StashDB) {
  db = next;
}

export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

export function emptyClaims(): Claims {
  return { other: [], terpenes: [], claimSource: '', claimNotes: '' };
}

export function newStrain(partial: Partial<Strain> = {}): Strain {
  const now = Date.now();
  return {
    id: uid(),
    name: '',
    aka: [],
    grower: '',
    source: '',
    batchNotes: '',
    lineage: '',
    labeledType: '',
    claims: emptyClaims(),
    aromaNotes: '',
    appearanceNotes: '',
    storageNotes: '',
    status: 'active',
    notes: '',
    photoIds: [],
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
}

export function newSession(partial: Partial<Session> = {}): Session {
  const now = Date.now();
  return {
    id: uid(),
    startedAt: now,
    method: 'joint',
    device: '',
    amount: { unit: 'hits' },
    intention: '',
    substances: [],
    substancesNotes: '',
    ratings: {},
    sideEffects: [],
    sideEffectsOther: '',
    useAgainFor: [],
    aromaTaste: '',
    notes: '',
    photoIds: [],
    complete: 0,
    updatedAt: now,
    ...partial,
  };
}

// ---------- Meta helpers ----------
export async function getMeta<T>(key: string): Promise<T | undefined> {
  const row = await db.meta.get(key);
  return row?.value as T | undefined;
}
export async function setMeta(key: string, value: unknown) {
  await db.meta.put({ key, value });
}

// ---------- CRUD ----------
export async function saveStrain(s: Strain) {
  s.updatedAt = Date.now();
  await db.strains.put(s);
  return s;
}

export async function saveSession(s: Session) {
  s.updatedAt = Date.now();
  await db.sessions.put(s);
  return s;
}

export async function deletePhotos(ids: string[]) {
  await db.photos.bulkDelete(ids);
}

export async function deleteSession(id: string) {
  await db.transaction('rw', db.sessions, db.photos, async () => {
    const s = await db.sessions.get(id);
    if (s) await deletePhotos(s.photoIds);
    await db.sessions.delete(id);
  });
}

/** Deletes a strain and its photos. Its sessions are kept but unlinked. */
export async function deleteStrain(id: string) {
  await db.transaction('rw', db.strains, db.sessions, db.photos, async () => {
    const s = await db.strains.get(id);
    if (s) await deletePhotos(s.photoIds);
    await db.sessions.where('strainId').equals(id).modify((x) => {
      delete x.strainId;
    });
    await db.strains.delete(id);
  });
}

/** The strain a session refers to: direct, or via a revealed blind trial. */
export function resolveStrainId(s: Session, trials: Map<string, BlindTrial>): string | undefined {
  if (s.strainId) return s.strainId;
  if (s.blindTrialId && s.blindCode) {
    const t = trials.get(s.blindTrialId);
    if (t?.revealedAt) return t.codes[s.blindCode];
  }
  return undefined;
}

export async function trialMap() {
  const all = await db.blindTrials.toArray();
  return new Map(all.map((t) => [t.id, t]));
}

/** Sessions for a strain, including sessions from revealed blind trials. */
export async function sessionsForStrain(strainId: string) {
  const trials = await trialMap();
  const all = await db.sessions.toArray();
  return all
    .filter((s) => resolveStrainId(s, trials) === strainId)
    .sort((a, b) => b.startedAt - a.startedAt);
}

/**
 * Removes photos no record points to (e.g. added to a form that was then cancelled)
 * and drops photo ids that point to nothing.
 */
export async function cleanupPhotos() {
  await db.transaction('rw', db.strains, db.sessions, db.photos, async () => {
    const [strains, sessions, photoKeys] = await Promise.all([db.strains.toArray(), db.sessions.toArray(), db.photos.toCollection().primaryKeys()]);
    const existing = new Set(photoKeys);
    const referenced = new Set<string>();
    for (const r of [...strains, ...sessions]) r.photoIds.forEach((p) => referenced.add(p));
    const orphans = photoKeys.filter((k) => !referenced.has(k));
    if (orphans.length) await db.photos.bulkDelete(orphans);
    for (const s of strains) {
      const ok = s.photoIds.filter((p) => existing.has(p));
      if (ok.length !== s.photoIds.length) await db.strains.update(s.id, { photoIds: ok });
    }
    for (const s of sessions) {
      const ok = s.photoIds.filter((p) => existing.has(p));
      if (ok.length !== s.photoIds.length) await db.sessions.update(s.id, { photoIds: ok });
    }
  });
}
