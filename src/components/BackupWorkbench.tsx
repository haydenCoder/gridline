import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import type { QsoRecord } from '../domain/qso';
import { createBackupDocument, parseBackupDocument, planBackupRestore, type BackupRestorationPlan } from '../domain/backup';
import { readBackupTextFile } from '../data/fileReader';
import './BackupWorkbench.css';

type PendingReader = { abort: () => void };

export default function BackupWorkbench({ contacts, onRestore }: {
  contacts: readonly QsoRecord[];
  onRestore: (records: QsoRecord[]) => void;
}) {
  const document = useMemo(() => createBackupDocument(contacts, new Date().toISOString()), [contacts]);
  const json = useMemo(() => JSON.stringify(document, null, 2), [document]);
  const filename = `gridline-backup-${document.exportedAt.slice(0, 10)}.json`;
  const [source, setSource] = useState('');
  const [fileName, setFileName] = useState('');
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<BackupRestorationPlan | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const readVersion = useRef(0);
  const pendingRead = useRef<PendingReader | null>(null);
  const fileInput = useRef<HTMLInputElement | null>(null);

  useEffect(() => () => {
    readVersion.current += 1;
    pendingRead.current?.abort();
  }, []);

  function resetRestore() {
    readVersion.current += 1;
    pendingRead.current?.abort();
    pendingRead.current = null;
    setSource('');
    setFileName('');
    setPlan(null);
    setError('');
    setMessage('');
    setLoading(false);
    if (fileInput.current) fileInput.current.value = '';
  }

  async function chooseBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const version = ++readVersion.current;
    pendingRead.current?.abort();
    setSource('');
    setPlan(null);
    setFileName('');
    setError('');
    setMessage('');
    setLoading(true);
    try {
      const pending = readBackupTextFile(file);
      pendingRead.current = pending;
      const text = await pending.promise;
      if (version !== readVersion.current) return;
      setSource(text);
      setFileName(file.name);
    } catch (reason) {
      if (version !== readVersion.current) return;
      setError(reason instanceof Error ? reason.message : 'Could not read this backup file.');
    } finally {
      if (version === readVersion.current) setLoading(false);
    }
  }

  function previewRestore() {
    try {
      const parsed = parseBackupDocument(source);
      setPlan(planBackupRestore(parsed.qsos, contacts));
      setError('');
      setMessage('');
    } catch (reason) {
      setPlan(null);
      setError(reason instanceof Error ? reason.message : 'This backup could not be parsed.');
    }
  }

  function restoreRecords() {
    if (!plan || plan.newRecords.length === 0) return;
    const count = plan.newRecords.length;
    const kept = plan.skippedExisting;
    onRestore(plan.newRecords);
    setPlan(null);
    setSource('');
    setFileName('');
    if (fileInput.current) fileInput.current.value = '';
    setMessage(`Restored ${count} ${count === 1 ? 'contact' : 'contacts'}${kept ? `; kept ${kept} existing ${kept === 1 ? 'contact' : 'contacts'} unchanged` : ''}.`);
  }

  return <section className="panel backup-workbench" aria-labelledby="backup-title">
    <div className="panel-heading"><div><p className="eyebrow">DURABILITY / RECORD BACKUPS</p><h2 id="backup-title">Backup and restore</h2></div><span className="live-label"><i />VERSION 1</span></div>
    <div className="backup-grid">
      <section className="backup-export" aria-labelledby="export-backup-title">
        <h3 id="export-backup-title">Download your log</h3>
        <p className="backup-description">A versioned, Gridline-specific JSON backup with internal record IDs, millisecond timestamps and retained ADIF extension fields. Station preferences and home-grid settings are not included.</p>
        <label>Backup JSON preview<textarea aria-label="Backup JSON preview" className="adif-editor backup-preview" readOnly spellCheck={false} value={json} /></label>
        <div className="workbench-actions">
          <a className="primary-button download-button" href={`data:application/json;charset=utf-8,${encodeURIComponent(json)}`} download={filename}>Download backup</a>
          <span>{contacts.length === 1 ? '1 contact' : `${contacts.length} contacts`} · JSON / UTF-8</span>
        </div>
      </section>
      <section className="backup-restore" aria-labelledby="restore-backup-title">
        <h3 id="restore-backup-title">Restore without overwriting</h3>
        <p className="backup-description">Only new records are merged. Existing IDs and contacts already in this log are preserved. Every record is validated before anything enters your logbook.</p>
        <div className="file-read-control backup-file-picker"><label>Gridline backup<input ref={fileInput} type="file" accept=".json" aria-label="Backup file input" onChange={chooseBackup} /></label><button type="button" className="secondary-button file-clear-button" onClick={resetRestore} disabled={!source && !fileName && !loading && !error}>Clear restore</button><p role="status">{loading ? 'Reading JSON backup…' : fileName ? <><strong>{fileName}</strong> staged locally. Preview before restoring.</> : 'Up to 2 MiB. Read locally; nothing is uploaded to a server.'}</p></div>
        <label>Restore JSON<textarea aria-label="Backup restore JSON" className="adif-editor backup-preview" readOnly spellCheck={false} value={source} /></label>
        {error && <p className="error-message" role="alert">{error}</p>}
        {plan && <div className="backup-restore-summary" role="status"><strong>{`${plan.newRecords.length} new ${plan.newRecords.length === 1 ? 'contact' : 'contacts'}`}</strong>{plan.skippedExisting > 0 && <span>{`${plan.skippedExisting} existing ${plan.skippedExisting === 1 ? 'record' : 'records'} kept`}</span>}{plan.newRecords.length === 0 && <p>All records are already in your log. Nothing needs restoring.</p>}</div>}
        {message && <p className="success-message" role="status">{message}</p>}
        <div className="workbench-actions">
          <button className="secondary-button" type="button" disabled={loading || !source} onClick={previewRestore}>Preview restore</button>
          <button className="primary-button" type="button" disabled={!plan || plan.newRecords.length === 0} onClick={restoreRecords}>{plan && plan.newRecords.length > 0 ? `Restore ${plan.newRecords.length} ${plan.newRecords.length === 1 ? 'contact' : 'contacts'}` : 'Restore contacts'}</button>
        </div>
      </section>
    </div>
  </section>;
}
