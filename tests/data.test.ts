import { beforeEach, describe, expect, it } from 'vitest';
import {
  StashDB,
  db,
  deleteSession,
  deleteStrain,
  newSession,
  newStrain,
  saveSession,
  saveStrain,
  sessionsForStrain,
  uid,
  useDatabase,
} from '../src/db';
import { averageRatings } from '../src/stats';
import { ensureSeeded, seedStrains } from '../src/seed';
import { createTrial, revealTrial } from '../src/blind';
import { csvEscape, exportBackup, importBackup, sessionsCsv } from '../src/backup';

beforeEach(async () => {
  useDatabase(new StashDB(`test-${uid()}`));
  await db.open();
});

describe('strains and sessions', () => {
  it('saves, reads, updates and deletes a strain', async () => {
    const s = await saveStrain(newStrain({ name: 'Test Kush' }));
    expect((await db.strains.get(s.id))?.name).toBe('Test Kush');
    s.status = 'finished';
    await saveStrain(s);
    expect((await db.strains.get(s.id))?.status).toBe('finished');
    await deleteStrain(s.id);
    expect(await db.strains.get(s.id)).toBeUndefined();
  });

  it('keeps sessions but unlinks them when their strain is deleted', async () => {
    const s = await saveStrain(newStrain({ name: 'Gone' }));
    const sess = await saveSession(newSession({ strainId: s.id }));
    await deleteStrain(s.id);
    const after = await db.sessions.get(sess.id);
    expect(after).toBeDefined();
    expect(after?.strainId).toBeUndefined();
  });

  it('deletes a session together with its photos', async () => {
    const photoId = uid();
    await db.photos.add({
      id: photoId, ownerType: 'session', ownerId: 'x', w: 1, h: 1, createdAt: 0,
      blob: new Blob(['a'], { type: 'image/jpeg' }), thumb: new Blob(['b'], { type: 'image/jpeg' }),
    });
    const sess = await saveSession(newSession({ photoIds: [photoId] }));
    await deleteSession(sess.id);
    expect(await db.photos.get(photoId)).toBeUndefined();
  });
});

describe('averageRatings', () => {
  it('skips blank ratings instead of counting them as zero', () => {
    const a = averageRatings([
      newSession({ ratings: { energy: 4, anxiety: 1 }, onsetMin: 10 }),
      newSession({ ratings: { energy: 2 } }),
      newSession({ ratings: {} }),
    ]);
    expect(a.n).toBe(3);
    expect(a.avg.energy).toBe(3);
    expect(a.count.energy).toBe(2);
    expect(a.avg.anxiety).toBe(1);
    expect(a.avg.focus).toBeUndefined();
    expect(a.onsetMin).toBe(10);
  });
});

describe('seed', () => {
  it('adds the six strains once', async () => {
    expect(await ensureSeeded()).toBe(true);
    expect(await ensureSeeded()).toBe(false);
    const all = await db.strains.toArray();
    expect(all).toHaveLength(6);
    expect(all.every((s) => s.grower === 'Don, High Torr Seed Co.')).toBe(true);
    const tropi = all.find((s) => s.name === 'Tropicolada')!;
    expect([tropi.claims.thc, tropi.claims.thcv, tropi.claims.cbd, tropi.claims.cbdv]).toEqual([4, 4, 4, 4]);
  });

  it('does not duplicate a strain that already exists by name', async () => {
    await saveStrain(newStrain({ name: 'pakistan 75' }));
    await ensureSeeded();
    expect(await db.strains.count()).toBe(seedStrains().length);
  });
});

describe('blind mode', () => {
  it('hides the strain until reveal, then resolves codes', async () => {
    const a = await saveStrain(newStrain({ name: 'A strain' }));
    const b = await saveStrain(newStrain({ name: 'B strain' }));
    const trial = await createTrial([a.id, b.id], 'test', () => 0);
    expect(Object.keys(trial.codes).sort()).toEqual(['A', 'B']);
    expect(new Set(Object.values(trial.codes))).toEqual(new Set([a.id, b.id]));

    const codeForA = Object.entries(trial.codes).find(([, id]) => id === a.id)![0];
    await saveSession(newSession({ blindTrialId: trial.id, blindCode: codeForA, ratings: { focus: 5 } }));

    expect(await sessionsForStrain(a.id)).toHaveLength(0);
    await revealTrial(trial.id);
    const revealed = await sessionsForStrain(a.id);
    expect(revealed).toHaveLength(1);
    expect(revealed[0].ratings.focus).toBe(5);
    expect(await sessionsForStrain(b.id)).toHaveLength(0);
  });

  it('rejects fewer than 2 or more than 4 strains', async () => {
    await expect(createTrial(['x'])).rejects.toThrow();
    await expect(createTrial(['a', 'b', 'c', 'd', 'e'])).rejects.toThrow();
  });
});

describe('CSV', () => {
  it('escapes commas, quotes, newlines and lists', () => {
    expect(csvEscape('plain')).toBe('plain');
    expect(csvEscape('a, b')).toBe('"a, b"');
    expect(csvEscape('say "hi"')).toBe('"say ""hi"""');
    expect(csvEscape('line1\nline2')).toBe('"line1\nline2"');
    expect(csvEscape(['dry mouth', 'racy'])).toBe('dry mouth; racy');
    expect(csvEscape(undefined)).toBe('');
    expect(csvEscape(0)).toBe('0');
  });

  it('writes one row per session with the strain name', async () => {
    const s = await saveStrain(newStrain({ name: 'Comma, Strain' }));
    await saveSession(newSession({ strainId: s.id, ratings: { mood: 4 }, notes: 'nice' }));
    const csv = await sessionsCsv();
    const lines = csv.trim().split('\r\n');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain('rating_mood');
    expect(lines[1]).toContain('"Comma, Strain"');
  });
});

describe('backup', () => {
  it('round-trips all data including photos', async () => {
    await ensureSeeded();
    const strain = (await db.strains.toArray())[0];
    const photoId = uid();
    const bytes = new Uint8Array([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9]);
    await db.photos.add({
      id: photoId, ownerType: 'strain', ownerId: strain.id, w: 10, h: 10, createdAt: 1,
      blob: new Blob([bytes], { type: 'image/jpeg' }), thumb: new Blob([bytes.slice(0, 3)], { type: 'image/jpeg' }),
    });
    strain.photoIds = [photoId];
    await saveStrain(strain);
    await saveSession(newSession({ strainId: strain.id, ratings: { energy: 3 }, sideEffects: ['dry mouth'] }));

    const zip = await exportBackup();

    useDatabase(new StashDB(`restore-${uid()}`));
    await db.open();
    const res = await importBackup(zip, 'replace');
    expect(res).toMatchObject({ strains: 6, sessions: 1, photos: 1 });

    const p = await db.photos.get(photoId);
    expect(new Uint8Array(await p!.blob.arrayBuffer())).toEqual(bytes);
    expect(p!.blob.type).toBe('image/jpeg');
    const sess = (await db.sessions.toArray())[0];
    expect(sess.sideEffects).toEqual(['dry mouth']);
    // Seed must not re-add strains after a restore.
    expect(await ensureSeeded()).toBe(false);
    expect(await db.strains.count()).toBe(6);
  });

  it('rejects a zip that is not a backup', async () => {
    const { zipSync, strToU8 } = await import('fflate');
    await expect(importBackup(zipSync({ 'x.txt': strToU8('hi') }), 'merge')).rejects.toThrow(/data.json/);
  });
});
