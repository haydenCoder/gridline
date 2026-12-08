import { useMemo, useState } from 'react';
import type { QsoInput, QsoRecord } from '../domain/qso';
import { parseAdif, serializeAdif } from '../domain/adif';
import './InterchangeWorkbench.css';
import CabrilloExporter from './CabrilloExporter';

interface ImportPreview {
  total: number;
  newRecords: QsoInput[];
  duplicates: number;
}

function identity(qso: QsoInput) {
  const time = new Date(qso.timestamp);
  const timestamp = Number.isNaN(time.getTime()) ? qso.timestamp : time.toISOString();
  return [qso.callsign.toUpperCase(), timestamp, qso.frequencyMHz, qso.mode.toUpperCase()].join('|');
}

export default function InterchangeWorkbench({
  contacts,
  onImport,
}: {
  contacts: readonly QsoRecord[];
  onImport: (records: QsoInput[]) => void;
}) {
  const [tab, setTab] = useState<'export' | 'import' | 'cabrillo'>('export');
  const [source, setSource] = useState('');
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const output = serializeAdif(contacts);
  const existing = useMemo(() => new Set(contacts.map(identity)), [contacts]);

  function changeTab(next: 'export' | 'import' | 'cabrillo') {
    setTab(next);
    setPreview(null);
    setMessage('');
    setError('');
  }

  function previewImport() {
    try {
      const parsed = parseAdif(source);
      const newRecords = parsed.filter((qso) => !existing.has(identity(qso)));
      setPreview({ total: parsed.length, newRecords, duplicates: parsed.length - newRecords.length });
      setError('');
      setMessage('');
    } catch (reason) {
      setPreview(null);
      setError(reason instanceof Error ? reason.message : 'Could not parse this ADIF file.');
    }
  }

  function importRecords() {
    if (!preview || preview.newRecords.length === 0) return;
    const count = preview.newRecords.length;
    onImport(preview.newRecords);
    setPreview(null);
    setSource('');
    setMessage(`Imported ${count} ${count === 1 ? 'contact' : 'contacts'} into your logbook.`);
  }

  return (
    <section className="interchange-page" aria-labelledby="interchange-title">
      <div className="page-heading">
        <div>
          <p className="eyebrow">INTERCHANGE / {tab === 'cabrillo' ? 'CABRILLO 3.0' : 'ADIF 3.1.8'}</p>
          <h1 id="interchange-title">Move your log.<br /><em>Keep every field.</em></h1>
        </div>
        <div className="station-chip"><span>FORMAT</span><strong>{tab === 'cabrillo' ? 'CBR / UTF-8' : 'ADI / UTF-8'}</strong><small>Local, standards-aware export</small></div>
      </div>
      <div className="workbench-tabs" role="group" aria-label="Interchange mode">
        <button type="button" className={tab === 'export' ? 'selected' : ''} onClick={() => changeTab('export')}>Export ADIF</button>
        <button type="button" className={tab === 'import' ? 'selected' : ''} onClick={() => changeTab('import')}>Import ADIF</button>
        <button type="button" className={tab === 'cabrillo' ? 'selected' : ''} onClick={() => changeTab('cabrillo')}>Cabrillo</button>
      </div>
      {tab === 'cabrillo' && <CabrilloExporter contacts={contacts} />}
      {tab !== 'cabrillo' && <section className="panel workbench-panel">
        {tab === 'export' ? (
          <>
            <div className="panel-heading"><div><p className="eyebrow">EXPORT PREFLIGHT</p><h2>ADIF preview</h2></div><span className="live-label"><i />{contacts.length === 1 ? '1 RECORD' : `${contacts.length} RECORDS`}</span></div>
            <div className="workbench-body">
              <p className="workbench-intro">This is the complete ADI payload generated from your local logbook. Unknown fields retained from imports remain in the output.</p>
              <label>ADIF export preview<textarea aria-label="ADIF export preview" className="adif-editor" readOnly spellCheck={false} value={output} /></label>
              <div className="workbench-actions">
                <a className="primary-button download-button" href={`data:text/plain;charset=utf-8,${encodeURIComponent(output)}`} download="gridline.adi">Download .adi</a>
                <span>ADIF 3.1.8 · UTC · {contacts.length === 1 ? '1 QSO' : `${contacts.length} QSOs`}</span>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="panel-heading"><div><p className="eyebrow">IMPORT DRY RUN</p><h2>Inspect before you commit</h2></div><span className="live-label"><i />LOCAL ONLY</span></div>
            <div className="workbench-body">
              <p className="workbench-intro">Paste an ADI file below. Gridline parses every record, skips exact duplicates, and preserves unfamiliar declared fields. Nothing enters your logbook on preview.</p>
              <label>ADIF import input<textarea aria-label="ADIF import input" className="adif-editor" spellCheck={false} placeholder="Paste ADIF records here, including <EOR> after each QSO…" value={source} onChange={(event) => { setSource(event.target.value); setPreview(null); setMessage(''); }} /></label>
              {error && <p className="error-message" role="alert">{error}</p>}
              {preview && <div className="import-summary" role="status"><strong>{`${preview.newRecords.length} ${preview.newRecords.length === 1 ? 'new contact' : 'new contacts'}`}</strong><span>{`${preview.total} parsed · ${preview.duplicates} ${preview.duplicates === 1 ? 'duplicate' : 'duplicates'} skipped`}</span></div>}
              {message && <p className="success-message" role="status">{message}</p>}
              <div className="workbench-actions">
                <button type="button" className="secondary-button" onClick={previewImport}>Preview import</button>
                <button type="button" className="primary-button" disabled={!preview || preview.newRecords.length === 0} onClick={importRecords}>{preview ? `Import ${preview.newRecords.length} ${preview.newRecords.length === 1 ? 'contact' : 'contacts'}` : 'Import contacts'}</button>
              </div>
            </div>
          </>
        )}
      </section>}
    </section>
  );
}
