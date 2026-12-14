import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';
import {
  RATING_KEYS,
  db,
  resolveStrainId,
  setMeta,
  trialMap,
  type BlindTrial,
  type Photo,
  type Session,
  type Strain,
} from './db';

export const BACKUP_FORMAT = 'stash-log-backup';
export const BACKUP_VERSION = 1;

type PhotoMeta = Omit<Photo, 'blob' | 'thumb'> & { blobType: string; thumbType: string };

interface BackupData {
  format: string;
  version: number;
  exportedAt: string;
  strains: Strain[];
  sessions: Session[];
  blindTrials: BlindTrial[];
  photos: PhotoMeta[];
  seedVersion?: number;
}

const photoPath = (id: string, kind: 'full' | 'thumb') => `photos/${id}${kind === 'thumb' ? '_thumb' : ''}.jpg`;

/** Builds a zip: data.json plus every photo and thumbnail as JPEG files. */
export async function exportBackup(): Promise<Uint8Array> {
  const [strains, sessions, blindTrials, photos, seed] = await Promise.all([
    db.strains.toArray(),
    db.sessions.toArray(),
    db.blindTrials.toArray(),
    db.photos.toArray(),
    db.meta.get('seedVersion'),
  ]);
  const files: Zippable = {};
  const photoMeta: PhotoMeta[] = [];
  for (const p of photos) {
    const { blob, thumb, ...rest } = p;
    files[photoPath(p.id, 'full')] = [new Uint8Array(await blob.arrayBuffer()), { level: 0 }];
    files[photoPath(p.id, 'thumb')] = [new Uint8Array(await thumb.arrayBuffer()), { level: 0 }];
    photoMeta.push({ ...rest, blobType: blob.type || 'image/jpeg', thumbType: thumb.type || 'image/jpeg' });
  }
  const data: BackupData = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    strains,
    sessions,
    blindTrials,
    photos: photoMeta,
    seedVersion: seed?.value as number | undefined,
  };
  files['data.json'] = strToU8(JSON.stringify(data, null, 2));
  return zipSync(files);
}

export async function markBackedUp() {
  await setMeta('lastBackupAt', Date.now());
}

export interface ImportResult {
  strains: number;
  sessions: number;
  photos: number;
  trials: number;
}

/**
 * Restores a backup zip. "replace" wipes everything first; "merge" adds records
 * and overwrites ones with the same id.
 */
export async function importBackup(zip: Uint8Array, mode: 'replace' | 'merge'): Promise<ImportResult> {
  const files = unzipSync(zip);
  const json = files['data.json'];
  if (!json) throw new Error('Not a Stash Log backup: data.json is missing.');
  const data = JSON.parse(strFromU8(json)) as BackupData;
  if (data.format !== BACKUP_FORMAT) throw new Error('Not a Stash Log backup.');
  if (data.version > BACKUP_VERSION) throw new Error('This backup is from a newer version of the app.');

  const photos: Photo[] = [];
  for (const m of data.photos) {
    const full = files[photoPath(m.id, 'full')];
    const thumb = files[photoPath(m.id, 'thumb')];
    if (!full || !thumb) continue;
    const { blobType, thumbType, ...rest } = m;
    photos.push({ ...rest, blob: new Blob([full as BlobPart], { type: blobType }), thumb: new Blob([thumb as BlobPart], { type: thumbType }) });
  }

  await db.transaction('rw', [db.strains, db.sessions, db.photos, db.blindTrials, db.meta], async () => {
    if (mode === 'replace') {
      await Promise.all([db.strains.clear(), db.sessions.clear(), db.photos.clear(), db.blindTrials.clear()]);
    }
    await db.strains.bulkPut(data.strains);
    await db.sessions.bulkPut(data.sessions);
    await db.blindTrials.bulkPut(data.blindTrials);
    await db.photos.bulkPut(photos);
    // Keep the seed from re-adding strains that the backup already has (or deliberately deleted).
    if (data.seedVersion) await db.meta.put({ key: 'seedVersion', value: data.seedVersion });
  });

  return {
    strains: data.strains.length,
    sessions: data.sessions.length,
    photos: photos.length,
    trials: data.blindTrials.length,
  };
}

// ---------- CSV ----------
export function csvEscape(v: unknown): string {
  if (v === undefined || v === null) return '';
  const s = Array.isArray(v) ? v.join('; ') : String(v);
  return /[",\r\n]/.test(s) || /^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function sessionsCsv(): Promise<string> {
  const [sessions, strains, trials] = await Promise.all([db.sessions.toArray(), db.strains.toArray(), trialMap()]);
  const names = new Map(strains.map((s) => [s.id, s.name]));
  sessions.sort((a, b) => a.startedAt - b.startedAt);
  const header = [
    'id', 'started_at', 'strain', 'blind_trial', 'blind_code', 'method', 'device', 'amount', 'amount_unit',
    'place', 'company', 'intention', 'sleep_hours', 'sleep_quality', 'food', 'substances', 'substances_notes',
    'mood_before', 'onset_min', 'peak_min', 'duration_min', ...RATING_KEYS.map((k) => `rating_${k}`),
    'side_effects', 'side_effects_other', 'use_again_for', 'aroma_taste', 'notes', 'photos', 'complete',
  ];
  const rows = sessions.map((s) => {
    const sid = resolveStrainId(s, trials);
    const trial = s.blindTrialId ? trials.get(s.blindTrialId) : undefined;
    return [
      s.id, new Date(s.startedAt).toISOString(), sid ? names.get(sid) ?? '' : '', trial?.name ?? '', s.blindCode,
      s.method, s.device, s.amount.value, s.amount.unit, s.place, s.company, s.intention, s.sleepHours,
      s.sleepQuality, s.food, s.substances, s.substancesNotes, s.moodBefore, s.onsetMin, s.peakMin,
      s.durationMin, ...RATING_KEYS.map((k) => s.ratings[k]), s.sideEffects, s.sideEffectsOther,
      s.useAgainFor, s.aromaTaste, s.notes, s.photoIds.length, s.complete ? 'yes' : 'no',
    ].map(csvEscape).join(',');
  });
  return [header.join(','), ...rows].join('\r\n') + '\r\n';
}
