import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { flushSync } from "react-dom";
import { createQsoRecord } from "./domain/qso";
import type { QsoInput, QsoRecord } from "./domain/qso";
import InterchangeWorkbench from "./components/InterchangeWorkbench";
import { loadMigratedQsos, putQsos } from "./data/qsoStore";
import ContactsMap from "./components/ContactsMap";
import StatsPanel from "./components/StatsPanel";
import CwWorkbench from "./components/CwWorkbench";
import WorkspaceNavigation, {
  type WorkspaceView,
} from "./components/WorkspaceNavigation";
import UtcClock from "./UtcClock";
import {
  utcDateTimeLocalValue,
  utcTimestampFromDateTimeLocal,
} from "./utcDateTime";
import { summarizeQsos } from "./domain/stats";
import {
  findDuplicateContact,
  validateQsoInput,
  type QsoFieldErrors,
} from "./domain/qsoValidation";
import "./styles.css";

const STORAGE_KEY = "gridline.qsos.v1";
const modes = ["FT8", "FT4", "SSB", "CW", "FM", "RTTY", "PSK31", "JS8"];

function blankForm() {
  return {
    callsign: "",
    timestamp: new Date().toISOString(),
    frequencyMHz: "14.074",
    mode: "FT8",
    grid: "",
    rstSent: "-05",
    rstReceived: "-05",
  };
}

function legacyContacts(): QsoRecord[] {
  try {
    const records: unknown = JSON.parse(
      localStorage.getItem(STORAGE_KEY) || "[]",
    );
    return Array.isArray(records) ? (records as QsoRecord[]) : [];
  } catch {
    return [];
  }
}

function FieldMessage({ id, message }: { id: string; message?: string }) {
  return message ? (
    <span id={id} className="field-error">
      {message}
    </span>
  ) : null;
}

function formatUtc(value: string) {
  return `${value.replace("T", " ").slice(0, 16)} UTC`;
}

export default function App() {
  const [contacts, setContacts] = useState<QsoRecord[]>(legacyContacts);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [form, setForm] = useState(blankForm);
  const [query, setQuery] = useState("");
  const [activeView, setActiveView] = useState<WorkspaceView>("logbook");
  const [homeLocator, setHomeLocator] = useState("");
  const migrationReady = useRef(false);
  const callsignInput = useRef<HTMLInputElement>(null);
  const entrySubmit = useRef<HTMLButtonElement>(null);
  const [storageError, setStorageError] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<QsoFieldErrors>({});
  const [pendingDuplicate, setPendingDuplicate] = useState<QsoRecord | null>(
    null,
  );

  useEffect(() => {
    let active = true;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(contacts));
    } catch {
      if (active) setStorageError(true);
    }
    if (migrationReady.current) {
      void putQsos(contacts).catch(() => {
        if (active) setStorageError(true);
      });
    }
    return () => {
      active = false;
    };
  }, [contacts]);

  useEffect(() => {
    let active = true;
    void loadMigratedQsos()
      .then((migrated) => {
        if (!active) return;
        migrationReady.current = true;
        setContacts((current) => {
          const merged = new Map(
            migrated.map((contact) => [contact.id, contact]),
          );
          current.forEach((contact) => merged.set(contact.id, contact));
          return [...merged.values()].sort((a, b) =>
            b.timestamp.localeCompare(a.timestamp),
          );
        });
      })
      .catch(() => {
        if (active) setStorageError(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (pendingDuplicate) {
          setPendingDuplicate(null);
          return;
        }
        if (editingId) {
          setEditingId(null);
          setPendingDuplicate(null);
          setFieldErrors({});
          setForm(blankForm());
        }
        return;
      }
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key === "Enter" &&
        activeView === "logbook"
      ) {
        event.preventDefault();
        entrySubmit.current?.click();
        return;
      }
      if (
        ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "") ||
        target?.isContentEditable
      )
        return;
      if (
        event.key.toLowerCase() !== "q" ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      )
        return;
      event.preventDefault();
      if (activeView !== "logbook") setQuery("");
      flushSync(() => setActiveView("logbook"));
      callsignInput.current?.focus();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [activeView, editingId, pendingDuplicate]);

  const analysis = useMemo(() => summarizeQsos(contacts), [contacts]);
  const visibleContacts = useMemo(() => {
    const needle = query.trim().toUpperCase();
    if (!needle) return contacts;
    return contacts.filter((contact) =>
      [contact.callsign, contact.grid, contact.mode].some((value) =>
        value.includes(needle),
      ),
    );
  }, [contacts, query]);

  function update(field: keyof ReturnType<typeof blankForm>, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => {
      const key = field as keyof QsoFieldErrors;
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
    setPendingDuplicate(null);
  }

  function logContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const candidate: QsoInput = {
      ...form,
      timestamp: form.timestamp,
      frequencyMHz: Number(form.frequencyMHz),
    };
    const issues = validateQsoInput(candidate);
    if (Object.keys(issues).length > 0) {
      setFieldErrors(issues);
      setPendingDuplicate(null);
      return;
    }
    const record = createQsoRecord(
      { ...candidate, timestamp: new Date(candidate.timestamp).toISOString() },
      editingId ?? globalThis.crypto.randomUUID(),
    );
    const duplicate = findDuplicateContact(
      contacts,
      record,
      editingId ?? undefined,
    );
    if (duplicate) {
      setPendingDuplicate(record);
      return;
    }
    commitContact(record);
  }

  function commitContact(record: QsoRecord) {
    setContacts((current) =>
      editingId
        ? current.map((contact) =>
            contact.id === editingId ? record : contact,
          )
        : [record, ...current],
    );
    setEditingId(null);
    setFieldErrors({});
    setPendingDuplicate(null);
    setForm((current) => ({
      ...blankForm(),
      frequencyMHz: current.frequencyMHz,
      mode: current.mode,
    }));
  }

  function startEditing(contact: QsoRecord) {
    setPendingDuplicate(null);
    setFieldErrors({});
    setEditingId(contact.id);
    setForm({ ...contact, frequencyMHz: String(contact.frequencyMHz) });
  }

  function removeContact(id: string) {
    setContacts((current) => current.filter((contact) => contact.id !== id));
    setConfirmDeleteId(null);
  }

  function importContacts(records: QsoInput[]) {
    const imported = records.map((qso) =>
      createQsoRecord(qso, globalThis.crypto.randomUUID()),
    );
    setContacts((current) => [...imported, ...current]);
  }

  function restoreBackup(records: QsoRecord[]) {
    setContacts((current) => {
      const merged = new Map(current.map((contact) => [contact.id, contact]));
      records.forEach((record) => {
        if (!merged.has(record.id)) merged.set(record.id, record);
      });
      return [...merged.values()].sort((a, b) =>
        b.timestamp.localeCompare(a.timestamp),
      );
    });
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#main">
          <span className="brand-mark" aria-hidden="true">
            G
          </span>
          <span>
            <strong>Gridline</strong>
            <small>AMATEUR RADIO LOGBOOK</small>
          </span>
        </a>
        <div className="topbar-status">
          <span className="local-status">
            <i />
            IN THIS BROWSER
          </span>
          <UtcClock />
        </div>
      </header>

      {storageError && (
        <div className="storage-warning" role="alert">
          <strong>Browser storage reported a problem.</strong>
          <p>
            Recent changes may not survive a reload. Download a JSON backup to
            keep a separate copy.
          </p>
          <button
            type="button"
            className="secondary-button"
            onClick={() => setActiveView("interchange")}
          >
            Open import / export
          </button>
        </div>
      )}

      <div className="workspace">
        <aside className="sidebar">
          <p className="eyebrow">YOUR STATION NOTEBOOK</p>
          <div className="desktop-navigation">
            <WorkspaceNavigation
              variant="sidebar"
              contactCount={contacts.length}
              activeView={activeView}
              onSelect={setActiveView}
            />
          </div>
          <div className="sidebar-note">
            <strong>Your log stays yours.</strong>
            <p>
              No account or cloud sync. Entries stay in this browser. The app
              does not connect to your radio.
            </p>
          </div>
        </aside>
        <WorkspaceNavigation
          variant="mobile"
          contactCount={contacts.length}
          activeView={activeView}
          onSelect={setActiveView}
        />
        <main id="main" className="main-content">
          {activeView === "logbook" ? (
            <>
              <section className="page-heading">
                <div>
                  <p className="eyebrow">AMATEUR RADIO / LOGBOOK</p>
                  <h1 id="logbook-title">Logbook</h1>
                  <p className="page-description">
                    A QSO is an amateur-radio contact. Record its details here;
                    your log stays in this browser.
                  </p>
                </div>
              </section>
              <section className="stats" aria-label="Logbook summary">
                <article>
                  <div>
                    <strong>{`${contacts.length} ${contacts.length === 1 ? "contact" : "contacts"}`}</strong>
                    <span>saved in this browser</span>
                  </div>
                </article>
                <article>
                  <div>
                    <strong>{analysis.totals.grids}</strong>
                    <span>grid squares worked</span>
                  </div>
                </article>
                <article>
                  <div>
                    <strong>{contacts[0]?.callsign || "—"}</strong>
                    <span>latest station</span>
                  </div>
                </article>
              </section>
              <div className="log-layout">
                <section
                  className="panel entry-panel"
                  aria-labelledby="new-contact-title"
                >
                  <div className="panel-heading">
                    <div>
                      <p className="eyebrow">NEW QSO</p>
                      <h2 id="new-contact-title">Log a contact</h2>
                    </div>
                    <span
                      className="key-hint"
                      title="Q focuses callsign · Ctrl/Command + Enter submits · Escape dismisses duplicate confirmation or editing"
                    >
                      Q
                    </span>
                  </div>
                  <form onSubmit={logContact} noValidate>
                    <label>
                      Callsign
                      <input
                        ref={callsignInput}
                        aria-label="Callsign"
                        required
                        aria-invalid={!!fieldErrors.callsign}
                        aria-errormessage={
                          fieldErrors.callsign ? "callsign-error" : undefined
                        }
                        autoComplete="off"
                        placeholder="VR2XLM"
                        value={form.callsign}
                        onChange={(event) =>
                          update("callsign", event.target.value)
                        }
                      />
                      <FieldMessage
                        id="callsign-error"
                        message={fieldErrors.callsign}
                      />
                    </label>
                    <div className="field-row">
                      <label>
                        Frequency (MHz)
                        <input
                          aria-label="Frequency (MHz)"
                          required
                          aria-invalid={!!fieldErrors.frequencyMHz}
                          aria-errormessage={
                            fieldErrors.frequencyMHz
                              ? "frequency-error"
                              : undefined
                          }
                          type="number"
                          min="0.000001"
                          step="0.000001"
                          value={form.frequencyMHz}
                          onChange={(event) =>
                            update("frequencyMHz", event.target.value)
                          }
                        />
                        <FieldMessage
                          id="frequency-error"
                          message={fieldErrors.frequencyMHz}
                        />
                      </label>
                      <label>
                        Mode
                        <select
                          aria-label="Mode"
                          value={form.mode}
                          onChange={(event) =>
                            update("mode", event.target.value)
                          }
                        >
                          {modes.map((mode) => (
                            <option key={mode}>{mode}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <div className="timestamp-field">
                      <label htmlFor="qso-utc">UTC timestamp</label>
                      <div className="timestamp-control">
                        <input
                          id="qso-utc"
                          aria-label="UTC timestamp"
                          aria-describedby="timestamp-help"
                          required
                          aria-invalid={!!fieldErrors.timestamp}
                          aria-errormessage={
                            fieldErrors.timestamp
                              ? "timestamp-error"
                              : undefined
                          }
                          type="datetime-local"
                          step={0.001}
                          spellCheck={false}
                          value={utcDateTimeLocalValue(form.timestamp)}
                          onChange={(event) =>
                            update(
                              "timestamp",
                              utcTimestampFromDateTimeLocal(event.target.value),
                            )
                          }
                        />
                        <button
                          type="button"
                          className="time-now-button"

                          title="Replace this timestamp with the current UTC time"
                          onClick={() =>
                            update("timestamp", new Date().toISOString())
                          }
                        >
                          Now
                        </button>
                      </div>
                      <span id="timestamp-help" className="field-hint">
                        Enter the UTC date and time, or click Now.
                      </span>
                      <FieldMessage
                        id="timestamp-error"
                        message={fieldErrors.timestamp}
                      />
                    </div>
                    <label>
                      Grid square <span className="optional">OPTIONAL</span>
                      <input
                        aria-label="Grid square"
                        aria-invalid={!!fieldErrors.grid}
                        aria-errormessage={
                          fieldErrors.grid ? "grid-error" : undefined
                        }
                        autoComplete="off"
                        placeholder="JO62"
                        value={form.grid}
                        onChange={(event) => update("grid", event.target.value)}
                      />
                      <FieldMessage
                        id="grid-error"
                        message={fieldErrors.grid}
                      />
                    </label>
                    <div className="field-row">
                      <label>
                        RST sent
                        <input
                          aria-label="RST sent"
                          value={form.rstSent}
                          onChange={(event) =>
                            update("rstSent", event.target.value)
                          }
                        />
                      </label>
                      <label>
                        RST received
                        <input
                          aria-label="RST received"
                          value={form.rstReceived}
                          onChange={(event) =>
                            update("rstReceived", event.target.value)
                          }
                        />
                      </label>
                    </div>
                    {Object.values(fieldErrors).some(Boolean) && (
                      <p className="entry-error-summary" role="alert">
                        Contact not logged. Check the highlighted fields and try
                        again.
                      </p>
                    )}
                    {pendingDuplicate && (
                      <div className="duplicate-warning" role="status">
                        <strong>Possible duplicate contact</strong>
                        <p>
                          {pendingDuplicate.callsign} at{" "}
                          {formatUtc(pendingDuplicate.timestamp)} has the same
                          time, frequency and mode as an existing contact.
                          Nothing new was saved.
                        </p>
                        <div className="duplicate-actions">
                          <button
                            type="button"
                            className="primary-button"
                            onClick={() => commitContact(pendingDuplicate)}
                          >
                            Log duplicate
                          </button>
                          <button
                            type="button"
                            className="secondary-button"
                            onClick={() => setPendingDuplicate(null)}
                          >
                            Keep existing
                          </button>
                        </div>
                      </div>
                    )}
                    <div className="entry-actions">
                      <button
                        ref={entrySubmit}
                        className="primary-button"
                        type="submit"
                      >
                        {editingId ? "Save contact" : "Log contact"}
                      </button>
                      {editingId && (
                        <button
                          className="secondary-button"
                          type="button"
                          onClick={() => {
                            setEditingId(null);
                            setPendingDuplicate(null);
                            setFieldErrors({});
                            setForm(blankForm());
                          }}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                    <p className="keyboard-guide">
                      <kbd>Q</kbd> Callsign<span> · </span>
                      <kbd>Ctrl/⌘ Enter</kbd> Save<span> · </span>
                      <kbd>Esc</kbd> Cancel
                    </p>
                  </form>
                </section>
                <section
                  id="logbook"
                  className="panel log-panel"
                  aria-labelledby="contact-log-title"
                >
                  <div className="panel-heading">
                    <div>
                      <p className="eyebrow">CONTACT HISTORY</p>
                      <h2 id="contact-log-title">Contact log</h2>
                    </div>
                    <span className="live-label">
                      <i />
                      LOCAL
                    </span>
                  </div>
                  <div className="contact-tools">
                    <label>
                      <span className="sr-only">Search contacts</span>
                      <input
                        aria-label="Search contacts"
                        placeholder="Search callsign, grid, or mode…"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                      />
                    </label>
                  </div>
                  {contacts.length === 0 ? (
                    <div className="empty-log">
                      <h3>No contacts yet</h3>
                      <p>
                        Record your first QSO with the form. Your entries stay
                        in this browser.
                      </p>
                      <p>
                        Just here to explore? You can practise Morse code
                        without logging a contact.
                      </p>
                      <button
                        className="secondary-button"
                        type="button"
                        onClick={() => setActiveView("cw")}
                      >
                        Try CW practice
                      </button>
                    </div>
                  ) : visibleContacts.length === 0 ? (
                    <div className="empty-log no-matches">
                      <h3>No contacts match “{query}”.</h3>
                      <p>Try another callsign, grid, or mode.</p>
                    </div>
                  ) : (
                    <div className="table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>TIME (UTC)</th>
                            <th>STATION</th>
                            <th>FREQ / MODE</th>
                            <th>GRID</th>
                            <th>RST</th>
                            <th>ACTIONS</th>
                          </tr>
                        </thead>
                        <tbody>
                          {visibleContacts.map((contact) => (
                            <tr key={contact.id}>
                              <td>
                                <time dateTime={contact.timestamp}>
                                  {formatUtc(contact.timestamp)}
                                </time>
                              </td>
                              <td>
                                <strong className="callsign">
                                  {contact.callsign}
                                </strong>
                              </td>
                              <td>
                                <strong>{contact.frequencyMHz}</strong>
                                <span className="mode-tag">{contact.mode}</span>
                              </td>
                              <td>{contact.grid || "—"}</td>
                              <td>
                                {contact.rstSent} / {contact.rstReceived}
                              </td>
                              <td className="row-actions">
                                {confirmDeleteId === contact.id ? (
                                  <>
                                    <button
                                      type="button"
                                      aria-label={`Confirm delete ${contact.callsign}`}
                                      className="danger-button"
                                      onClick={() => removeContact(contact.id)}
                                    >
                                      Confirm
                                    </button>
                                    <button
                                      type="button"
                                      aria-label={`Cancel delete ${contact.callsign}`}
                                      onClick={() => setConfirmDeleteId(null)}
                                    >
                                      Cancel
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      aria-label={`Edit ${contact.callsign}`}
                                      onClick={() => startEditing(contact)}
                                    >
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      aria-label={`Delete ${contact.callsign}`}
                                      className="danger-button"
                                      onClick={() =>
                                        setConfirmDeleteId(contact.id)
                                      }
                                    >
                                      Delete
                                    </button>
                                  </>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  <footer className="log-footer">
                    <span>NEWEST FIRST</span>
                    <span>Stored locally · no upload</span>
                  </footer>
                </section>
              </div>
            </>
          ) : activeView === "statistics" ? (
            <StatsPanel
              stats={analysis}
              onInspectGrid={(grid) => {
                setQuery(grid);
                setActiveView("logbook");
              }}
              onStartLogging={() => setActiveView("logbook")}
            />
          ) : activeView === "interchange" ? (
            <InterchangeWorkbench
              contacts={contacts}
              onImport={importContacts}
              onBackupRestore={restoreBackup}
            />
          ) : activeView === "cw" ? (
            <CwWorkbench />
          ) : (
            <section className="map-page" aria-labelledby="map-title">
              <div className="page-heading">
                <div>
                  <p className="eyebrow">GEOGRAPHY / MAIDENHEAD</p>
                  <h1 id="map-title">Maidenhead map</h1>
                  <p className="page-description">
                    See the grid-square centres of your logged contacts. Add a
                    home grid for distances and initial bearings.
                  </p>
                </div>
              </div>
              <div className="panel home-grid-control">
                <label>
                  Home grid <span className="optional">OPTIONAL</span>
                  <input
                    aria-label="Home grid"
                    autoComplete="off"
                    placeholder="e.g. FN31"
                    value={homeLocator}
                    onChange={(event) => setHomeLocator(event.target.value)}
                  />
                </label>
                <p>
                  Distances are calculated between grid-square centres, not
                  exact addresses. The map is drawn offline without map tiles.
                </p>
              </div>
              <ContactsMap contacts={contacts} homeLocator={homeLocator} />
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
