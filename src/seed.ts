import { db, emptyClaims, getMeta, newStrain, setMeta, type Strain } from './db';

export const SEED_VERSION = 1;

const GROWER = 'Don, High Torr Seed Co.';
const SOURCE = 'Ithaca CannaMarket';
const BATCH = 'Sun-grown, veganic. 2026 Finger Lakes outdoor harvest.';
const PURCHASE = '2026-12';

function seedStrain(p: Partial<Strain>): Strain {
  return newStrain({
    grower: GROWER,
    source: SOURCE,
    batchNotes: BATCH,
    purchaseDate: PURCHASE,
    ...p,
    claims: { ...emptyClaims(), ...(p.claims ?? {}) },
  });
}

export function seedStrains(): Strain[] {
  return [
    seedStrain({
      name: "Lamb's Breath",
      lineage: "Grower's Lamb's Bread line (Jamaican sativa)",
      labeledType: 'sativa',
      notes: 'Name to confirm with grower.',
    }),
    seedStrain({
      name: 'Jamaican Marker',
      aka: ['Mark of the Lamb (possibly the same)'],
      lineage: "Lamb's Bread x Permanent Marker (per grower)",
      notes: 'Possibly the same as his "Mark of the Lamb". Confirm with grower.',
    }),
    seedStrain({
      name: 'Tropicolada',
      lineage: 'GTR Seeds Tropicolada 4V',
      claims: {
        ...emptyClaims(),
        thc: 4,
        thcv: 4,
        cbd: 4,
        cbdv: 4,
        terpenes: ['terpinolene'],
        claimSource: 'Source / breeder (GTR Seeds)',
        claimNotes: '~4% each THC/THCV/CBD/CBDV per source. Breeder notes say terpinolene-forward.',
      },
      aromaNotes: 'Smells piney.',
    }),
    seedStrain({
      name: 'Royal THCV',
      lineage: 'Royal Queen Seeds: Pure African Sativa x Durban Haze',
      claims: {
        ...emptyClaims(),
        thc: 7,
        thcv: 7,
        claimSource: 'Breeder spec (Royal Queen Seeds)',
        claimNotes: '~7% THC / ~7% THCV per breeder spec.',
      },
    }),
    seedStrain({
      name: 'Northern Lights #10',
      labeledType: 'sativa hybrid',
      notes: 'Grower labels it a sativa hybrid; seed listings say mostly indica.',
    }),
    seedStrain({
      name: 'Pakistan 75',
      lineage: 'Pakistani landrace',
      labeledType: 'indica',
      claims: {
        ...emptyClaims(),
        claimSource: 'Grower',
        claimNotes: "Grower's favorite indica. Reportedly good for sleep.",
      },
    }),
  ];
}

/** Adds the seed strains once per seed version. Safe to call on every start. */
export async function ensureSeeded(): Promise<boolean> {
  const v = (await getMeta<number>('seedVersion')) ?? 0;
  if (v >= SEED_VERSION) return false;
  await db.transaction('rw', db.strains, db.meta, async () => {
    // Don't add if a strain of that name already exists (e.g. after importing a backup).
    const existing = new Set((await db.strains.toArray()).map((s) => s.name.toLowerCase()));
    const toAdd = seedStrains().filter((s) => !existing.has(s.name.toLowerCase()));
    await db.strains.bulkAdd(toAdd);
    await setMeta('seedVersion', SEED_VERSION);
  });
  return true;
}
