import { db, uid, type BlindTrial } from './db';

export const CODES = ['A', 'B', 'C', 'D'] as const;

function shuffle<T>(xs: T[], rand: () => number = Math.random): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Picks a random code for each of 2–4 strains. */
export async function createTrial(strainIds: string[], name = '', rand?: () => number): Promise<BlindTrial> {
  const unique = [...new Set(strainIds)];
  if (unique.length < 2 || unique.length > 4) throw new Error('Pick 2 to 4 different strains.');
  const shuffled = shuffle(unique, rand);
  const codes: Record<string, string> = {};
  shuffled.forEach((id, i) => (codes[CODES[i]] = id));
  const trial: BlindTrial = {
    id: uid(),
    name: name || `Blind test ${new Date().toLocaleDateString()}`,
    createdAt: Date.now(),
    strainIds: unique,
    codes,
  };
  await db.blindTrials.add(trial);
  return trial;
}

export async function revealTrial(id: string) {
  await db.blindTrials.update(id, { revealedAt: Date.now() });
}

export async function activeTrials() {
  return (await db.blindTrials.toArray()).filter((t) => !t.revealedAt);
}

export async function deleteTrial(id: string) {
  // Sessions keep their code; they just won't resolve to a strain any more.
  await db.blindTrials.delete(id);
}
