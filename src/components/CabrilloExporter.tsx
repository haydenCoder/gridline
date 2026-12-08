import { useEffect, useMemo, useState } from 'react';
import { serializeCabrillo } from '../domain/cabrillo';
import type { QsoRecord } from '../domain/qso';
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

export default function CabrilloExporter({ contacts }: { contacts: readonly QsoRecord[] }) {
  const [station, setStation] = useState<StationForm>(loadStation);
  const [profile, setProfile] = useState<Profile>(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}').profile === 'checklog' ? 'checklog' : 'generic'; }
    catch { return 'generic'; }
  });
  useEffect(() => localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...station, profile })), [station, profile]);
  const validCallsign = station.callsign.trim().length > 0;
  const validGrid = /^[a-rA-R]{2}[0-9]{2}(?:[a-xA-X]{2})?$/.test(station.grid.trim());
  const canExport = validCallsign && validGrid;
  const output = useMemo(() => canExport ? serializeCabrillo(contacts, { profile, station: {
    ...station,
    name: station.name || undefined,
    email: station.email || undefined,
    club: station.club || undefined,
    operators: station.operators.trim().split(/\s+/).filter(Boolean),
  } }) : '', [contacts, profile, station, canExport]);
  const callsign = station.callsign.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-') || 'station';
  function update(key: keyof StationForm, value: string) {
    setStation(current => ({ ...current, [key]: value }));
  }
  return <section className="panel workbench-panel cabrillo-panel" aria-labelledby="cabrillo-title">
    <div className="panel-heading"><div><p className="eyebrow">CONTEST INTERCHANGE</p><h2 id="cabrillo-title">Cabrillo v3 export</h2></div><span className="live-label"><i />{contacts.length === 1 ? '1 QSO' : `${contacts.length} QSOS`}</span></div>
    <div className="workbench-body">
      <p className="workbench-intro">A bounded generic RST + grid layout, or a checklog marked CATEGORY-OPERATOR: CHECKLOG. Gridline does not invent sponsor exchanges, contest names, or claimed scores.</p>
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
      {!canExport && <p className="error-message" role="status">Enter a station callsign and a valid four- or six-character Maidenhead grid before downloading.</p>}
      <div className="workbench-actions">
        <a className={`primary-button download-button ${!canExport ? 'disabled-link' : ''}`} href={`data:text/plain;charset=utf-8,${encodeURIComponent(output)}`} download={`gridline-${callsign}.cbr`} aria-disabled={!canExport} onClick={event => { if (!canExport) event.preventDefault(); }}>Download .cbr</a>
        <span>Cabrillo 3.0 · UTC · kHz · {contacts.length === 1 ? '1 QSO' : `${contacts.length} QSOs`}</span>
      </div>
    </div>
  </section>;
}
