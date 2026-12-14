import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AMOUNT_UNITS,
  METHODS,
  RATING_KEYS,
  RATING_LABELS,
  SIDE_EFFECT_CHIPS,
  SUBSTANCE_CHIPS,
  USE_AGAIN_CHIPS,
  db,
  deleteSession,
  newSession,
  saveSession,
  type Session,
} from '../db';
import { activeTrials } from '../blind';
import { AMOUNT_LABELS, toLocalInput } from '../format';
import { back, go, queryParam } from '../router';
import { ChoiceChips, Field, Header, MultiChips, PhotoField, Rating5, Section, Stepper } from '../components/ui';

const AMOUNT_PRESETS: Record<Session['amount']['unit'], number[]> = {
  hits: [1, 2, 3, 4, 5],
  bowls: [0.5, 1, 2],
  jointFraction: [0.25, 0.33, 0.5, 1],
  other: [],
};

/** Fields carried over from the last session to make logging fast. */
async function draftFromLast(): Promise<Session> {
  const last = await db.sessions.orderBy('startedAt').last();
  const s = newSession();
  if (!last) return s;
  s.method = last.method;
  s.device = last.device;
  s.amount = { unit: last.amount.unit };
  s.place = last.place;
  s.company = last.company;
  if (last.strainId) {
    const strain = await db.strains.get(last.strainId);
    if (strain?.status === 'active') s.strainId = strain.id;
  }
  return s;
}

export function SessionForm({ id }: { id: string }) {
  const isNew = id === 'new';
  const [s, setS] = useState<Session>();
  const strains = useLiveQuery(() => db.strains.where('status').equals('active').sortBy('name'), []);
  const trials = useLiveQuery(() => activeTrials(), []);

  useEffect(() => {
    (async () => {
      if (isNew) {
        const d = await draftFromLast();
        const strainParam = queryParam('strain');
        const trialParam = queryParam('trial');
        if (strainParam) {
          d.strainId = strainParam;
        } else if (trialParam) {
          delete d.strainId;
          d.blindTrialId = trialParam;
        }
        setS(d);
      } else {
        setS(await db.sessions.get(id));
      }
    })();
  }, [id, isNew]);

  if (!s) return <Header title={isNew ? 'New session' : 'Session'} />;

  const up = (p: Partial<Session>) => setS({ ...s, ...p });
  const upRatings = (k: (typeof RATING_KEYS)[number], v?: number) => up({ ratings: { ...s.ratings, [k]: v } });

  const save = async (complete?: boolean) => {
    const out = { ...s };
    if (complete !== undefined) out.complete = complete ? 1 : 0;
    await saveSession(out);
    if (isNew) go('');
    else back('history');
  };

  const pickStrain = (strainId: string) => up({ strainId: s.strainId === strainId ? undefined : strainId, blindTrialId: undefined, blindCode: undefined });
  const pickCode = (trialId: string, code: string) =>
    s.blindTrialId === trialId && s.blindCode === code
      ? up({ blindTrialId: undefined, blindCode: undefined })
      : up({ strainId: undefined, blindTrialId: trialId, blindCode: code });

  const strainKnown = !!(s.strainId || s.blindCode);
  const ratedCount = RATING_KEYS.filter((k) => s.ratings[k] !== undefined).length;

  return (
    <div className="page with-footer">
      <Header
        title={isNew ? 'New session' : 'Session'}
        left={
          <button className="link" onClick={() => back('')}>
            Cancel
          </button>
        }
        right={
          !isNew && (
            <button
              className="link danger"
              onClick={async () => {
                if (confirm('Delete this session?')) {
                  await deleteSession(s.id);
                  back('history');
                }
              }}
            >
              Delete
            </button>
          )
        }
      />

      <div className="card">
        <div className="field-label">Strain</div>
        {trials && trials.length > 0 && (
          <div className="blind-pick">
            {trials.map((t) => (
              <div key={t.id}>
                <div className="muted small">{t.name}</div>
                <div className="chips">
                  {Object.keys(t.codes).map((c) => (
                    <button key={c} type="button" className={'chip code' + (s.blindTrialId === t.id && s.blindCode === c ? ' on' : '')} onClick={() => pickCode(t.id, c)}>
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="chips">
          {strains?.map((st) => (
            <button key={st.id} type="button" className={'chip' + (s.strainId === st.id ? ' on' : '')} onClick={() => pickStrain(st.id)}>
              {st.name}
            </button>
          ))}
        </div>
        {!strainKnown && <div className="muted small">No strain picked. You can still save.</div>}
      </div>

      <div className="card">
        <div className="field-label">Method</div>
        <ChoiceChips options={METHODS} value={s.method} clearable={false} onChange={(v) => v && up({ method: v })} />
        <Field label="Device">
          <input value={s.device} placeholder="e.g. Mighty, glass spoon" onChange={(e) => up({ device: e.target.value })} />
        </Field>
      </div>

      <div className="card">
        <div className="field-label">Amount</div>
        <ChoiceChips options={AMOUNT_UNITS} labels={AMOUNT_LABELS} value={s.amount.unit} clearable={false} onChange={(u) => u && up({ amount: { unit: u, value: undefined } })} />
        <Stepper
          value={s.amount.value}
          step={s.amount.unit === 'hits' ? 1 : s.amount.unit === 'jointFraction' ? 0.25 : 0.5}
          presets={AMOUNT_PRESETS[s.amount.unit]}
          onChange={(v) => up({ amount: { ...s.amount, value: v } })}
        />
      </div>

      <div className="card">
        <div className="field-label">Setting</div>
        <div className="row gap wrap">
          <ChoiceChips options={['home', 'out'] as const} value={s.place} onChange={(v) => up({ place: v })} />
          <ChoiceChips options={['alone', 'social'] as const} value={s.company} onChange={(v) => up({ company: v })} />
        </div>
      </div>

      <Section title="Before" hint="intention, sleep, food, substances, mood" defaultOpen={!isNew}>
        <Field label="Intention">
          <input value={s.intention} placeholder="e.g. focus on a project, unwind" onChange={(e) => up({ intention: e.target.value })} />
        </Field>
        <div className="field-label">Sleep last night</div>
        <Stepper value={s.sleepHours} step={0.5} suffix="hours" onChange={(v) => up({ sleepHours: v })} />
        <Rating5 label="Sleep quality" low="poor" high="great" value={s.sleepQuality} onChange={(v) => up({ sleepQuality: v })} />
        <div className="field-label">Food</div>
        <ChoiceChips options={['empty', 'light', 'full'] as const} value={s.food} onChange={(v) => up({ food: v })} />
        <div className="field-label">Other substances and medications</div>
        <MultiChips options={SUBSTANCE_CHIPS} exclusive={['none']} value={s.substances} onChange={(v) => up({ substances: v })} />
        <input value={s.substancesNotes} placeholder="Details (what, how much, when)" onChange={(e) => up({ substancesNotes: e.target.value })} />
        <Rating5 label="Mood before" low="low" high="great" value={s.moodBefore} onChange={(v) => up({ moodBefore: v })} />
      </Section>

      <Section title="Effects" hint={isNew ? 'fill in later' : `${ratedCount}/8 rated`} defaultOpen={!isNew}>
        <div className="grid3">
          <Field label="Onset">
            <Stepper value={s.onsetMin} step={5} suffix="min" onChange={(v) => up({ onsetMin: v })} />
          </Field>
          <Field label="Peak">
            <Stepper value={s.peakMin} step={5} suffix="min" onChange={(v) => up({ peakMin: v })} />
          </Field>
          <Field label="Duration">
            <Stepper value={s.durationMin} step={15} suffix="min" onChange={(v) => up({ durationMin: v })} />
          </Field>
        </div>
        <p className="muted small">Onset and peak are minutes after you started; duration is the total.</p>
        {RATING_KEYS.map((k) => (
          <Rating5 key={k} label={RATING_LABELS[k].label} low={RATING_LABELS[k].low} high={RATING_LABELS[k].high} value={s.ratings[k]} onChange={(v) => upRatings(k, v)} />
        ))}
        <div className="field-label">Side effects</div>
        <MultiChips options={SIDE_EFFECT_CHIPS} value={s.sideEffects} onChange={(v) => up({ sideEffects: v })} />
        {s.sideEffects.includes('other') && <input value={s.sideEffectsOther} placeholder="Other side effects" onChange={(e) => up({ sideEffectsOther: e.target.value })} />}
        <div className="field-label">Would use again for</div>
        <MultiChips options={USE_AGAIN_CHIPS} exclusive={['no']} value={s.useAgainFor} onChange={(v) => up({ useAgainFor: v })} />
      </Section>

      <Section title="Notes & photos" defaultOpen={!isNew}>
        <Field label="Aroma / taste">
          <textarea rows={2} value={s.aromaTaste} onChange={(e) => up({ aromaTaste: e.target.value })} />
        </Field>
        <Field label="Notes">
          <textarea rows={3} value={s.notes} onChange={(e) => up({ notes: e.target.value })} />
        </Field>
        <PhotoField ids={s.photoIds} ownerType="session" ownerId={s.id} onChange={(ids) => up({ photoIds: ids })} />
        <Field label="Date & time">
          <input type="datetime-local" value={toLocalInput(s.startedAt)} onChange={(e) => e.target.value && up({ startedAt: new Date(e.target.value).getTime() })} />
        </Field>
      </Section>

      <footer className="footer">
        {isNew ? (
          <button className="btn primary big" onClick={() => save(false)}>
            Save — finish later
          </button>
        ) : s.complete ? (
          <button className="btn primary big" onClick={() => save()}>
            Save
          </button>
        ) : (
          <>
            <button className="btn big" onClick={() => save()}>
              Save
            </button>
            <button className="btn primary big" onClick={() => save(true)}>
              Done ✓
            </button>
          </>
        )}
      </footer>
    </div>
  );
}
