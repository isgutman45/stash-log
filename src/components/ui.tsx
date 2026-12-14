import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Photo } from '../db';
import { addPhoto } from '../photos';

export function Header({ title, left, right }: { title: string; left?: ReactNode; right?: ReactNode }) {
  return (
    <header className="topbar">
      <div className="topbar-side">{left}</div>
      <h1>{title}</h1>
      <div className="topbar-side right">{right}</div>
    </header>
  );
}

export function Section({ title, children, defaultOpen = true, hint }: { title: string; children: ReactNode; defaultOpen?: boolean; hint?: string }) {
  return (
    <details className="section" open={defaultOpen}>
      <summary>
        <span>{title}</span>
        {hint && <span className="muted small">{hint}</span>}
      </summary>
      <div className="section-body">{children}</div>
    </details>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="muted small">{hint}</span>}
    </label>
  );
}

/** Single-choice chips. Tapping the selected chip clears it when `clearable`. */
export function ChoiceChips<T extends string>({
  options,
  value,
  onChange,
  labels,
  clearable = true,
}: {
  options: readonly T[];
  value?: T;
  onChange: (v: T | undefined) => void;
  labels?: Partial<Record<T, string>>;
  clearable?: boolean;
}) {
  return (
    <div className="chips" role="radiogroup">
      {options.map((o) => (
        <button
          type="button"
          key={o}
          role="radio"
          aria-checked={value === o}
          className={'chip' + (value === o ? ' on' : '')}
          onClick={() => onChange(value === o && clearable ? undefined : o)}
        >
          {labels?.[o] ?? o}
        </button>
      ))}
    </div>
  );
}

/** Multi-choice chips. An exclusive option (e.g. "none", "no") clears the others. */
export function MultiChips({ options, value, onChange, exclusive = [] }: { options: string[]; value: string[]; onChange: (v: string[]) => void; exclusive?: string[] }) {
  const toggle = (o: string) => {
    if (value.includes(o)) return onChange(value.filter((x) => x !== o));
    if (exclusive.includes(o)) return onChange([o]);
    onChange([...value.filter((x) => !exclusive.includes(x)), o]);
  };
  return (
    <div className="chips">
      {options.map((o) => (
        <button type="button" key={o} aria-pressed={value.includes(o)} className={'chip' + (value.includes(o) ? ' on' : '')} onClick={() => toggle(o)}>
          {o}
        </button>
      ))}
    </div>
  );
}

export function Rating5({ label, low, high, value, onChange }: { label: string; low?: string; high?: string; value?: number; onChange: (v: number | undefined) => void }) {
  return (
    <div className="rating">
      <div className="rating-head">
        <span>{label}</span>
        {(low || high) && (
          <span className="muted small">
            1 {low} · 5 {high}
          </span>
        )}
      </div>
      <div className="rating-row" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button type="button" key={n} role="radio" aria-checked={value === n} className={'rate' + (value === n ? ' on' : '')} onClick={() => onChange(value === n ? undefined : n)}>
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Stepper({ value, onChange, step = 1, min = 0, suffix, presets }: { value?: number; onChange: (v: number | undefined) => void; step?: number; min?: number; suffix?: string; presets?: number[] }) {
  const set = (v: number) => onChange(Math.max(min, Math.round(v * 100) / 100));
  return (
    <div className="stepper-wrap">
      <div className="stepper">
        <button type="button" className="step-btn" onClick={() => set((value ?? 0) - step)} aria-label="decrease">
          −
        </button>
        <input
          inputMode="decimal"
          value={value ?? ''}
          placeholder="–"
          onChange={(e) => {
            const t = e.target.value.trim();
            if (t === '') return onChange(undefined);
            const n = Number(t);
            if (Number.isFinite(n)) onChange(n);
          }}
        />
        {suffix && <span className="muted small suffix">{suffix}</span>}
        <button type="button" className="step-btn" onClick={() => set((value ?? 0) + step)} aria-label="increase">
          +
        </button>
      </div>
      {presets && (
        <div className="chips tight">
          {presets.map((p) => (
            <button type="button" key={p} className={'chip small' + (value === p ? ' on' : '')} onClick={() => onChange(p)}>
              {p}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function useObjectUrl(blob?: Blob) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!blob) return setUrl(undefined);
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url;
}

export function Thumb({ photoId, className = 'thumb', full = false, onClick }: { photoId?: string; className?: string; full?: boolean; onClick?: () => void }) {
  const photo = useLiveQuery(() => (photoId ? db.photos.get(photoId) : undefined), [photoId]);
  const url = useObjectUrl(full ? photo?.blob : photo?.thumb);
  if (!photoId || !url) return <div className={className + ' placeholder'} onClick={onClick} />;
  return <img className={className} src={url} alt="" onClick={onClick} />;
}

function PhotoViewer({ photo, onClose, onDelete }: { photo: Photo; onClose: () => void; onDelete: () => void }) {
  const url = useObjectUrl(photo.blob);
  return (
    <div className="viewer" onClick={onClose}>
      {url && <img src={url} alt="" />}
      <div className="viewer-bar" onClick={(e) => e.stopPropagation()}>
        <button className="btn" onClick={onClose}>
          Close
        </button>
        <button
          className="btn danger"
          onClick={() => {
            if (confirm('Delete this photo?')) onDelete();
          }}
        >
          Delete
        </button>
      </div>
    </div>
  );
}

/** Photo picker with separate camera and library buttons (capture skips the library on Android). */
export function PhotoField({ ids, onChange, ownerType, ownerId }: { ids: string[]; onChange: (ids: string[]) => void; ownerType: Photo['ownerType']; ownerId: string }) {
  const cam = useRef<HTMLInputElement>(null);
  const lib = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState<Photo>();
  const handle = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      const added: string[] = [];
      for (const f of Array.from(files)) {
        try {
          added.push(await addPhoto(f, ownerType, ownerId));
        } catch (e) {
          alert(`Could not read ${f.name}: ${(e as Error).message}`);
        }
      }
      onChange([...ids, ...added]);
    } finally {
      setBusy(false);
      if (cam.current) cam.current.value = '';
      if (lib.current) lib.current.value = '';
    }
  };
  return (
    <div>
      {ids.length > 0 && (
        <div className="photo-grid">
          {ids.map((id) => (
            <Thumb key={id} photoId={id} onClick={async () => setViewing(await db.photos.get(id))} />
          ))}
        </div>
      )}
      <div className="row gap">
        <button type="button" className="btn" disabled={busy} onClick={() => cam.current?.click()}>
          📷 Camera
        </button>
        <button type="button" className="btn" disabled={busy} onClick={() => lib.current?.click()}>
          🖼 Library
        </button>
        {busy && <span className="muted small">Resizing…</span>}
      </div>
      <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={(e) => handle(e.target.files)} />
      <input ref={lib} type="file" accept="image/*" multiple hidden onChange={(e) => handle(e.target.files)} />
      {viewing && (
        <PhotoViewer
          photo={viewing}
          onClose={() => setViewing(undefined)}
          onDelete={async () => {
            await db.photos.delete(viewing.id);
            onChange(ids.filter((x) => x !== viewing.id));
            setViewing(undefined);
          }}
        />
      )}
    </div>
  );
}

export function Bar({ value, max = 5, label, sub }: { value?: number; max?: number; label: string; sub?: string }) {
  const pct = value === undefined ? 0 : Math.max(0, Math.min(1, value / max)) * 100;
  return (
    <div className="bar">
      <div className="bar-label">
        <span>{label}</span>
        <span className="muted">{value === undefined ? '–' : value.toFixed(1)}{sub ? ` ${sub}` : ''}</span>
      </div>
      <div className="bar-track">
        <div className="bar-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty muted">{children}</div>;
}
