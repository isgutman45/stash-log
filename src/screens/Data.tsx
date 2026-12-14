import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, getMeta } from '../db';
import { exportBackup, importBackup, markBackedUp, sessionsCsv } from '../backup';
import { downloadBlob, fmtDate, today } from '../format';
import { go } from '../router';
import { Header } from '../components/ui';

function useStorageInfo() {
  const [info, setInfo] = useState<{ persisted?: boolean; usage?: number; quota?: number }>({});
  const refresh = async () => {
    const persisted = await navigator.storage?.persisted?.();
    const est = await navigator.storage?.estimate?.();
    setInfo({ persisted, usage: est?.usage, quota: est?.quota });
  };
  useEffect(() => {
    refresh();
  }, []);
  return { info, refresh };
}

const mb = (n?: number) => (n === undefined ? '?' : `${(n / 1024 / 1024).toFixed(1)} MB`);

export function Data() {
  const counts = useLiveQuery(async () => ({
    strains: await db.strains.count(),
    sessions: await db.sessions.count(),
    photos: await db.photos.count(),
    lastBackup: await getMeta<number>('lastBackupAt'),
  }), []);
  const { info, refresh } = useStorageInfo();
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState('');

  const doExport = async () => {
    setBusy('Building backup…');
    try {
      const zip = await exportBackup();
      downloadBlob(new Blob([zip as BlobPart], { type: 'application/zip' }), `stash-log-backup-${today()}.zip`);
      await markBackedUp();
    } catch (e) {
      alert('Backup failed: ' + (e as Error).message);
    } finally {
      setBusy('');
    }
  };

  const mode = useRef<'merge' | 'replace'>('merge');
  const pick = (m: 'merge' | 'replace') => {
    if (m === 'replace' && !confirm('Replace deletes ALL current data on this device, then restores the backup. Continue?')) return;
    mode.current = m;
    file.current?.click();
  };

  const doImport = async (f?: File) => {
    if (!f) return;
    const replace = mode.current === 'replace';
    setBusy('Restoring…');
    try {
      const r = await importBackup(new Uint8Array(await f.arrayBuffer()), replace ? 'replace' : 'merge');
      alert(`Restored ${r.strains} strains, ${r.sessions} sessions, ${r.photos} photos, ${r.trials} blind tests.`);
    } catch (e) {
      alert('Import failed: ' + (e as Error).message);
    } finally {
      setBusy('');
      if (file.current) file.current.value = '';
    }
  };

  return (
    <div className="page">
      <Header
        title="Data & backup"
        left={
          <button className="link" onClick={() => go('more')}>
            ‹ More
          </button>
        }
      />

      <div className="card warn-card">
        <strong>Your data lives only on this device.</strong>
        <p className="small">
          There is no account and no server. Clearing this browser's site data, uninstalling the browser, or deleting the home-screen app can delete everything. Back up
          regularly and keep the file somewhere safe (Files, iCloud Drive, Google Drive…).
        </p>
      </div>

      <div className="card">
        <div className="kv-inline">
          <span>Last backup</span>
          <strong>{counts?.lastBackup ? fmtDate(counts.lastBackup) : 'never'}</strong>
        </div>
        <div className="muted small">
          {counts?.strains} strains · {counts?.sessions} sessions · {counts?.photos} photos
        </div>
        <button className="btn primary big" disabled={!!busy} onClick={doExport}>
          Export full backup (.zip)
        </button>
        <p className="muted small">Contains data.json plus every photo as a JPEG. A monthly reminder appears on the home screen.</p>
        <button
          className="btn"
          disabled={!!busy}
          onClick={async () => downloadBlob(new Blob([await sessionsCsv()], { type: 'text/csv' }), `stash-log-sessions-${today()}.csv`)}
        >
          Export sessions as CSV
        </button>
        <div className="row gap">
          <button className="btn grow" disabled={!!busy} onClick={() => pick('merge')}>
            Import: merge
          </button>
          <button className="btn grow" disabled={!!busy} onClick={() => pick('replace')}>
            Import: replace
          </button>
        </div>
        <p className="muted small">Merge adds the backup to what's here (same records are overwritten). Replace wipes this device first.</p>
        <input ref={file} type="file" accept=".zip,application/zip" hidden onChange={(e) => doImport(e.target.files?.[0])} />
        {busy && <div className="muted">{busy}</div>}
      </div>

      <div className="card">
        <strong>Storage</strong>
        <div className="kv-inline">
          <span>Persistent storage</span>
          <strong>{info.persisted === undefined ? 'unknown' : info.persisted ? 'granted' : 'not granted'}</strong>
        </div>
        <div className="kv-inline">
          <span>Used</span>
          <span>
            {mb(info.usage)} of {mb(info.quota)}
          </span>
        </div>
        {!info.persisted && (
          <button
            className="btn"
            onClick={async () => {
              await navigator.storage?.persist?.();
              refresh();
            }}
          >
            Ask browser to keep data
          </button>
        )}
        <p className="muted small">
          Persistent storage makes the browser less likely to evict data when space is low. It is not a backup. On iPhone, add the app to your Home Screen: Safari can remove
          data from sites you haven't opened in 7 days, but Home Screen web apps are exempt.
        </p>
      </div>
    </div>
  );
}

export function More() {
  return (
    <div className="page">
      <Header title="More" />
      <div className="list">
        <button className="list-row" onClick={() => go('blind')}>
          <div className="grow row-title">Blind tests</div>
          <span className="chev">›</span>
        </button>
        <button className="list-row" onClick={() => go('data')}>
          <div className="grow row-title">Data & backup</div>
          <span className="chev">›</span>
        </button>
      </div>
      <div className="card small muted">
        Stash Log keeps everything on this device. No accounts, analytics, or network calls. Cannabinoid and terpene figures are grower/breeder claims, not lab
        results you've verified.
      </div>
    </div>
  );
}
