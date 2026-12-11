import { useEffect, useMemo, useState } from 'react';
import { serializeCabrillo } from '../domain/cabrillo';
import type { QsoInput, QsoRecord } from '../domain/qso';
import { validateQsoInput } from '../domain/qsoValidation';
import CabrilloImporter from './CabrilloImporter';
import './CabrilloExporter.css';

const STORAGE_KEY = 'gridline.station.v1';
type StationForm = { callsign: string; grid: string; name: string; email: string; club: string; operators: string };
type Profile = 'generic' | 'checklog';
const blank: StationForm = { callsign: '', grid: '', name: '', email: '', club: '', operators: '' };

function loadStation(): StationForm {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    if (!parsed || typeof parsed !== 'object') return blank;
    const value = parsed as Partial<StationForm>;
    return Object.fromEntries(Object.keys(blank).map(key =>
      [key, typeof value[key as keyof StationForm] === 'string' ? value[key as keyof StationForm] : '']
    )) as StationForm;
  } catch { return blank; }
}

export default function CabrilloExporter({ contacts, onImport }: { contacts: readonly QsoRecord[]; onImport?: (records: QsoInput[]) => void }) {
  const [station, setStation] = useState<StationForm>(loadStation);
  const [profile, setProfile] = useState<Profile>(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}').profile === 'checklog' ? 'checklog' : 'generic'; }
    catch { return 'generic'; }
  });
  const [workflow, setWorkflow] = useState<'export' | 'import'>('export');
  useEffect(() => localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...station, profile })), [station, profile]);
  const gridPattern = /^[a-rA-R]{2}[0-9]{2}(?:[a-xA-X]{2})?$/;
  const validCallsign = /^[A-Z0-9][A-Z0-9/-]{2,17}$/i.test(station.callsign.trim()) && /[0-9]/.test(station.callsign);
  const validGrid = gridPattern.test(station.grid.trim());
  const validContacts = contacts.every(contact =>
    Object.keys(validateQsoInput(contact)).length === 0 &&
    gridPattern.test(contact.grid.trim()) &&
    /^[A-Za-z0-9]{1,12}$/.test(contact.mode.trim()) &&
    /^[+-]?\S{1,10}$/.test(contact.rstSent.trim()) &&
    /^[+-]?\S{1,10}$/.test(contact.rstReceived.trim())
  );
  const validStandardFields = validCallsign && validGrid && validContacts;
  const { output, error: exportError } = useMemo(() => {
    if (!validStandardFields) return { output: '', error: '' };
    try {
      return { output: serializeCabrillo(contacts, { profile, station: {
        ...station,
        name: station.name || undefined,
        email: station.email || undefined,
        club: station.club || undefined,
        operators: station.operators.trim().split(/\s+/).filter(Boolean),
      } }), error: '' };
    } catch (reason) {
      return {
        output: '',
        error: reason instanceof Error ? reason.message : 'Could not create Cabrillo output. Check the station metadata and QSO fields.',
      };
    }
  }, [contacts, profile, station, validStandardFields]);
  const canExport = validStandardFields && !exportError;
  const callsign = station.callsign.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-') || 'station';
  function update(key: keyof StationForm, value: string) {
    setStation(current => ({ ...current, [key]: value }));
  }
  return <section className="panel workbench-panel cabrillo-panel" aria-labelledby="cabrillo-title">
    <div className="panel-heading"><div><p className="eyebrow">CONTEST INTERCHANGE</p><h2 id="cabrillo-title">{workflow === 'export' ? 'Cabrillo v3 export' : 'Cabrillo v3 import'}</h2></div><span className="live-label"><i />{contacts.length === 1 ? '1 QSO' : `${contacts.length} QSOS`}</span></div>
    <div className="workbench-body">
      <p className="workbench-intro">A bounded generic RST + grid layout, or a checklog marked CATEGORY-OPERATOR: CHECKLOG. Gridline does not invent sponsor exchanges, contest names, or claimed scores.</p>
      <div className="cabrillo-mode" role="group" aria-label="Cabrillo workflow">
        <button type="button" aria-pressed={workflow === 'export'} onClick={() => setWorkflow('export')}>Cabrillo export</button>
        {onImport && <button type="button" aria-pressed={workflow === 'import'} onClick={() => setWorkflow('import')}>Cabrillo import</button>}
      </div>
      {workflow === 'export' ? <>
        <div className="station-profile">
          <label>STATION CALLSIGN *<input required aria-required="true" value={station.callsign} onChange={event => update('callsign', event.target.value)} placeholder="VR2XLM" /></label>
          <label>STATION GRID *<input required aria-required="true" value={station.grid} onChange={event => update('grid', event.target.value)} placeholder="OL72" /></label>
          <label>NAME (OPTIONAL)<input value={station.name} onChange={event => update('name', event.target.value)} /></label>
          <label>CONTACT EMAIL (OPTIONAL)<input type="email" value={station.email} onChange={event => update('email', event.target.value)} /></label>
          <label>CLUB (OPTIONAL)<input value={station.club} onChange={event => update('club', event.target.value)} /></label>
          <label>OPERATORS (OPTIONAL)<input value={station.operators} onChange={event => update('operators', event.target.value)} placeholder="CALL1 @CALL2" /></label>
        </div>
        <fieldset className="profile-choice"><legend>LOG PROFILE</legend>
          <label><input type="radio" name="profile" checked={profile === 'generic'} onChange={() => setProfile('generic')} /> Generic RST + grid</label>
          <label><input type="radio" name="profile" checked={profile === 'checklog'} onChange={() => setProfile('checklog')} /> Checklog profile</label>
        </fieldset>
        <label>CABRILLO EXPORT PREVIEW<textarea aria-label="Cabrillo export preview" className="adif-editor cabrillo-preview" readOnly spellCheck={false} value={output} /></label>
        {!validStandardFields && <p className="error-message" role="status">Use a supported station callsign and grid. For this bounded export, each QSO also needs a valid grid, callsign, positive frequency, timestamp, mode and both signal reports. Use ADIF when a record lacks a required field.</p>}
        {exportError && <p className="error-message" role="alert">{exportError}</p>}
        <div className="workbench-actions">
          <a className={`primary-button download-button ${!canExport ? 'disabled-link' : ''}`} href={`data:text/plain;charset=utf-8,${encodeURIComponent(output)}`} download={`gridline-${callsign}.cbr`} aria-disabled={!canExport} onClick={event => { if (!canExport) event.preventDefault(); }}>Download .cbr</a>
          <span>Cabrillo 3.0 · UTC · kHz · {contacts.length === 1 ? '1 QSO' : `${contacts.length} QSOs`}</span>
        </div>
      </> : onImport ? <CabrilloImporter contacts={contacts} onImport={onImport} /> : null}
    </div>
  </section>;
}
