import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { parseCabrillo, type ParsedCabrillo } from '../domain/cabrillo';
import type { QsoInput, QsoRecord } from '../domain/qso';
import { qsoIdentity } from '../domain/qsoValidation';
import { readCabrilloTextFile, type PendingTextRead } from '../data/fileReader';

interface Preview {
  parsed: ParsedCabrillo;
  newRecords: QsoInput[];
  duplicates: number;
}

export default function CabrilloImporter({
  contacts,
  onImport,
}: {
  contacts: readonly QsoRecord[];
  onImport: (records: QsoInput[]) => void;
}) {
  const input = useRef<HTMLInputElement | null>(null);
  const pending = useRef<PendingTextRead | null>(null);
  const version = useRef(0);
  const [busy, setBusy] = useState(false);
  const [source, setSource] = useState('');
  const [fileName, setFileName] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => () => {
    version.current += 1;
    pending.current?.abort();
  }, []);

  function abortRead() {
    version.current += 1;
    pending.current?.abort();
    pending.current = null;
    setBusy(false);
  }

  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    abortRead();
    const currentVersion = version.current;
    setBusy(true);
    setSource('');
    setPreview(null);
    setMessage('');
    setError('');
    setFileName('');
    try {
      const read = readCabrilloTextFile(file);
      pending.current = read;
      const text = await read.promise;
      if (version.current !== currentVersion) return;
      setSource(text);
      setFileName(file.name);
    } catch (reason) {
      if (version.current !== currentVersion) return;
      setError(reason instanceof Error ? reason.message : 'Could not read this Cabrillo file.');
    } finally {
      if (version.current === currentVersion) setBusy(false);
    }
  }

  function editSource(value: string) {
    abortRead();
    if (input.current) input.current.value = '';
    setSource(value);
    setFileName('');
    setPreview(null);
    setMessage('');
    setError('');
  }

  function createPreview() {
    try {
      const parsed = parseCabrillo(source);
      const seen = new Set(contacts.map(qsoIdentity));
      const newRecords = parsed.records.filter((record) => {
        const identity = qsoIdentity(record);
        if (seen.has(identity)) return false;
        seen.add(identity);
        return true;
      });
      setPreview({ parsed, newRecords, duplicates: parsed.records.length - newRecords.length });
      setError('');
      setMessage('');
    } catch (reason) {
      setPreview(null);
      setError(reason instanceof Error ? reason.message : 'Could not parse this Cabrillo file.');
    }
  }

  function clear() {
    abortRead();
    pending.current = null;
    if (input.current) input.current.value = '';
    setSource('');
    setFileName('');
    setPreview(null);
    setMessage('');
    setError('');
  }

  function confirmImport() {
    if (!preview || preview.newRecords.length === 0) return;
    onImport(preview.newRecords);
    const count = preview.newRecords.length;
    clear();
    setMessage(`Imported ${count} ${count === 1 ? 'contact' : 'contacts'}. Use ADIF or a JSON backup when exact original milliseconds and record IDs matter.`);
  }

  return (
    <section className="cabrillo-file-import" aria-labelledby="cabrillo-import-title">
      <p className="eyebrow">LOCAL IMPORT / PREVIEW FIRST</p>
      <h3 id="cabrillo-import-title">Import a Cabrillo log</h3>
      <p className="workbench-intro">Read Gridline’s bounded generic or checklog layout from a local .cbr or .cab file. Unsupported headers and changed column layouts are rejected instead of being discarded silently.</p>
      <label className="file-input-label">Cabrillo file<input ref={input} aria-label="Cabrillo import file" type="file" accept=".cbr,.cab,text/plain" disabled={busy} onChange={(event) => { void chooseFile(event); }} /></label>
      <label className="cabrillo-import-source">Cabrillo text<textarea aria-label="Cabrillo import text" className="adif-editor" rows={6} wrap="off" value={source} onChange={(event) => editSource(event.target.value)} placeholder="START-OF-LOG: 3.0" spellCheck={false} /></label>
      {fileName && <p className="file-name">{fileName} selected locally. Nothing has been imported yet.</p>}
      <div className="workbench-actions">
        <button className="primary-button" type="button" disabled={busy || !source.trim()} onClick={createPreview}>Preview Cabrillo import</button>
        <button className="secondary-button" type="button" onClick={clear}>Clear import</button>
      </div>
      {busy && <p role="status">Reading the local Cabrillo file…</p>}
      {error && <p className="error-message" role="alert">{error}</p>}
      {preview && (
        <section className="import-preview" aria-label="Cabrillo import preview">
          <p><strong>{preview.newRecords.length} new {preview.newRecords.length === 1 ? 'contact' : 'contacts'}</strong> · {preview.duplicates} duplicate {preview.duplicates === 1 ? 'row' : 'rows'} skipped · {preview.parsed.records.length} parsed</p>
          <p>File station: {preview.parsed.station.callsign} / {preview.parsed.station.grid} · {preview.parsed.profile}. Your station settings stay unchanged.</p>
          <ul className="cabrillo-import-notes">{preview.parsed.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
          <p className="field-help">Duplicate checks use callsign, restored minute-based UTC, frequency and the mode present in this file. DG is not automatically treated as an original FT8, FT4 or JS8 record. Existing QSOs are not overwritten.</p>
          <div className="workbench-actions">
            <button className="primary-button" type="button" disabled={!preview.newRecords.length} onClick={confirmImport}>Import {preview.newRecords.length} new {preview.newRecords.length === 1 ? 'contact' : 'contacts'}</button>
            <button className="secondary-button" type="button" onClick={() => setPreview(null)}>Discard preview</button>
          </div>
        </section>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
