import { useEffect, useState } from 'react';
import { db, deleteStrain, newStrain, saveStrain, type Claims, type Strain } from '../db';
import { back, go } from '../router';
import { ChoiceChips, Field, Header, PhotoField, Section } from '../components/ui';

const numOrUndef = (t: string) => {
  const n = parseFloat(t);
  return t.trim() === '' || !Number.isFinite(n) ? undefined : n;
};

function PctInput({ label, value, onChange }: { label: string; value?: number; onChange: (v?: number) => void }) {
  const [text, setText] = useState(value?.toString() ?? '');
  return (
    <Field label={`${label} %`}>
      <input
        inputMode="decimal"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          onChange(numOrUndef(e.target.value));
        }}
      />
    </Field>
  );
}

/** Text input for a comma-separated list. */
function ListInput({ value, onChange, placeholder }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  const [text, setText] = useState(value.join(', '));
  return (
    <input
      value={text}
      placeholder={placeholder}
      onChange={(e) => {
        setText(e.target.value);
        onChange(e.target.value.split(',').map((x) => x.trim()).filter(Boolean));
      }}
    />
  );
}

function otherToText(o: Claims['other']) {
  return o.map((x) => (x.pct !== undefined ? `${x.name} ${x.pct}` : x.name)).join(', ');
}
function textToOther(t: string): Claims['other'] {
  return t
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => {
      const m = x.match(/^(.*?)\s+([\d.]+)\s*%?$/);
      return m ? { name: m[1], pct: Number(m[2]) } : { name: x };
    });
}

export function StrainForm({ id }: { id: string }) {
  const isNew = id === 'new';
  const [s, setS] = useState<Strain>();
  const [otherText, setOtherText] = useState('');

  useEffect(() => {
    (async () => {
      const found = isNew ? newStrain() : await db.strains.get(id);
      setS(found);
      if (found) setOtherText(otherToText(found.claims.other));
    })();
  }, [id, isNew]);

  if (!s) return <Header title="Strain" />;
  const up = (p: Partial<Strain>) => setS({ ...s, ...p });
  const upC = (p: Partial<Claims>) => setS({ ...s, claims: { ...s.claims, ...p } });

  const save = async () => {
    if (!s.name.trim()) return alert('Give the strain a name.');
    await saveStrain({ ...s, name: s.name.trim(), claims: { ...s.claims, other: textToOther(otherText) } });
    go(`strain/${s.id}`);
  };

  return (
    <div className="page with-footer">
      <Header
        title={isNew ? 'New strain' : 'Edit strain'}
        left={
          <button className="link" onClick={() => back('strains')}>
            Cancel
          </button>
        }
        right={
          !isNew && (
            <button
              className="link danger"
              onClick={async () => {
                if (confirm(`Delete ${s.name}? Its sessions are kept but unlinked.`)) {
                  await deleteStrain(s.id);
                  go('strains');
                }
              }}
            >
              Delete
            </button>
          )
        }
      />

      <div className="card">
        <Field label="Name">
          <input value={s.name} autoFocus={isNew} onChange={(e) => up({ name: e.target.value })} />
        </Field>
        <Field label="Also known as" hint="Separate with commas">
          <ListInput value={s.aka} onChange={(v) => up({ aka: v })} />
        </Field>
        <div className="field-label">Status</div>
        <ChoiceChips options={['active', 'finished'] as const} value={s.status} clearable={false} onChange={(v) => v && up({ status: v })} />
      </div>

      <Section title="Source">
        <Field label="Grower">
          <input value={s.grower} onChange={(e) => up({ grower: e.target.value })} />
        </Field>
        <Field label="Where bought">
          <input value={s.source} onChange={(e) => up({ source: e.target.value })} />
        </Field>
        <Field label="Purchase date" hint="e.g. 2026-12 or 2026-12-14">
          <input value={s.purchaseDate ?? ''} onChange={(e) => up({ purchaseDate: e.target.value || undefined })} />
        </Field>
        <Field label="Batch / harvest notes">
          <textarea rows={2} value={s.batchNotes} onChange={(e) => up({ batchNotes: e.target.value })} />
        </Field>
        <Field label="Lineage">
          <input value={s.lineage} onChange={(e) => up({ lineage: e.target.value })} />
        </Field>
        <Field label="Type as labeled by grower">
          <input value={s.labeledType} placeholder="e.g. sativa, indica, hybrid" onChange={(e) => up({ labeledType: e.target.value })} />
        </Field>
      </Section>

      <Section title="Grower / breeder claims" hint="claimed, not tested" defaultOpen={!isNew}>
        <div className="grid3">
          <PctInput label="THC" value={s.claims.thc} onChange={(v) => upC({ thc: v })} />
          <PctInput label="THCV" value={s.claims.thcv} onChange={(v) => upC({ thcv: v })} />
          <PctInput label="CBD" value={s.claims.cbd} onChange={(v) => upC({ cbd: v })} />
          <PctInput label="CBDV" value={s.claims.cbdv} onChange={(v) => upC({ cbdv: v })} />
          <PctInput label="CBG" value={s.claims.cbg} onChange={(v) => upC({ cbg: v })} />
        </div>
        <Field label="Other cannabinoids" hint='e.g. "CBN 0.5, CBC 1"'>
          <input value={otherText} onChange={(e) => setOtherText(e.target.value)} />
        </Field>
        <Field label="Terpenes" hint="Separate with commas">
          <ListInput value={s.claims.terpenes} onChange={(v) => upC({ terpenes: v })} />
        </Field>
        <Field label="Who claims this">
          <input value={s.claims.claimSource} placeholder="grower, breeder, seed listing…" onChange={(e) => upC({ claimSource: e.target.value })} />
        </Field>
        <Field label="Claim notes">
          <textarea rows={2} value={s.claims.claimNotes} onChange={(e) => upC({ claimNotes: e.target.value })} />
        </Field>
      </Section>

      <Section title="My notes" defaultOpen={!isNew}>
        <Field label="Aroma">
          <textarea rows={2} value={s.aromaNotes} onChange={(e) => up({ aromaNotes: e.target.value })} />
        </Field>
        <Field label="Appearance">
          <textarea rows={2} value={s.appearanceNotes} onChange={(e) => up({ appearanceNotes: e.target.value })} />
        </Field>
        <Field label="Storage" hint="jar, humidity pack…">
          <input value={s.storageNotes} onChange={(e) => up({ storageNotes: e.target.value })} />
        </Field>
        <Field label="Notes">
          <textarea rows={3} value={s.notes} onChange={(e) => up({ notes: e.target.value })} />
        </Field>
      </Section>

      <Section title="Photos" defaultOpen>
        <PhotoField ids={s.photoIds} ownerType="strain" ownerId={s.id} onChange={(ids) => up({ photoIds: ids })} />
      </Section>

      <footer className="footer">
        <button className="btn primary big" onClick={save}>
          Save strain
        </button>
      </footer>
    </div>
  );
}
