import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import type { QsoInput, QsoRecord } from "../domain/qso";
import { parseAdif, serializeAdif } from "../domain/adif";
import { qsoIdentity } from "../domain/qsoValidation";
import { readAdifTextFile } from "../data/fileReader";
import "./InterchangeWorkbench.css";
import CabrilloExporter from "./CabrilloExporter";
import BackupWorkbench from "./BackupWorkbench";

interface ImportPreview {
  total: number;
  newRecords: QsoInput[];
  duplicates: number;
}

export default function InterchangeWorkbench({
  contacts,
  onImport,
  onBackupRestore,
}: {
  contacts: readonly QsoRecord[];
  onImport: (records: QsoInput[]) => void;
  onBackupRestore: (records: QsoRecord[]) => void;
}) {
  const [tab, setTab] = useState<"export" | "import" | "cabrillo" | "backup">(
    "export",
  );
  const [source, setSource] = useState("");
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileLoading, setFileLoading] = useState(false);
  const fileLoadVersion = useRef(0);
  const pendingRead = useRef<{ abort: () => void } | null>(null);
  const fileInput = useRef<HTMLInputElement | null>(null);

  useEffect(
    () => () => {
      fileLoadVersion.current += 1;
      pendingRead.current?.abort();
    },
    [],
  );
  const output = serializeAdif(contacts);
  const existing = useMemo(
    () => new Set(contacts.map(qsoIdentity)),
    [contacts],
  );

  function changeTab(next: "export" | "import" | "cabrillo" | "backup") {
    fileLoadVersion.current += 1;
    setFileLoading(false);
    setTab(next);
    setFileName("");
    setPreview(null);
    setMessage("");
    setError("");
  }

  async function selectFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const version = ++fileLoadVersion.current;
    pendingRead.current?.abort();
    setSource("");
    setPreview(null);
    setMessage("");
    setError("");
    setFileName("");
    setFileLoading(true);
    try {
      const pending = readAdifTextFile(file);
      pendingRead.current = pending;
      const text = await pending.promise;
      if (version !== fileLoadVersion.current) return;
      setSource(text);
      setFileName(file.name);
    } catch (reason) {
      if (version !== fileLoadVersion.current) return;
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not read this ADIF file.",
      );
    } finally {
      if (version === fileLoadVersion.current) setFileLoading(false);
    }
  }

  function editSource(event: ChangeEvent<HTMLTextAreaElement>) {
    fileLoadVersion.current += 1;
    setFileLoading(false);
    setFileName("");
    setSource(event.target.value);
    setPreview(null);
    setMessage("");
    setError("");
  }

  function clearPayload() {
    fileLoadVersion.current += 1;
    pendingRead.current?.abort();
    pendingRead.current = null;
    setSource("");
    setFileName("");
    setPreview(null);
    setMessage("");
    setError("");
    setFileLoading(false);
    if (fileInput.current) fileInput.current.value = "";
  }

  function previewImport() {
    try {
      const parsed = parseAdif(source);
      const seen = new Set(existing);
      const newRecords = parsed.filter((qso) => {
        const identity = qsoIdentity(qso);
        if (seen.has(identity)) return false;
        seen.add(identity);
        return true;
      });
      setPreview({
        total: parsed.length,
        newRecords,
        duplicates: parsed.length - newRecords.length,
      });
      setError("");
      setMessage("");
    } catch (reason) {
      setPreview(null);
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not parse this ADIF file.",
      );
    }
  }

  function importRecords() {
    if (!preview || preview.newRecords.length === 0) return;
    const count = preview.newRecords.length;
    onImport(preview.newRecords);
    setPreview(null);
    setSource("");
    fileInput.current && (fileInput.current.value = "");
    setFileName("");
    setMessage(
      `Imported ${count} ${count === 1 ? "contact" : "contacts"} into your logbook.`,
    );
  }

  return (
    <section className="interchange-page" aria-labelledby="interchange-title">
      <div className="page-heading">
        <div>
          <p className="eyebrow">
            INTERCHANGE /{" "}
            {tab === "cabrillo"
              ? "CABRILLO 3.0"
              : tab === "backup"
                ? "BACKUP V1"
                : "ADIF 3.1.8"}
          </p>
          <h1 id="interchange-title">Import and export</h1>
          <p className="page-description">
            Move QSOs in and out with local preview. ADIF and JSON backup
            preserve supported record details; Cabrillo uses a generic or
            checklog profile.
          </p>
        </div>
        <div className="station-chip">
          <span>FORMAT</span>
          <strong>
            {tab === "cabrillo"
              ? "CBR / UTF-8"
              : tab === "backup"
                ? "BKP / UTF-8"
                : "ADI / UTF-8"}
          </strong>
          <small>Local, standards-aware export</small>
        </div>
      </div>
      <div
        className="workbench-tabs"
        role="group"
        aria-label="Interchange mode"
      >
        <button
          type="button"
          className={tab === "export" ? "selected" : ""}
          onClick={() => changeTab("export")}
        >
          Export ADIF
        </button>
        <button
          type="button"
          className={tab === "import" ? "selected" : ""}
          onClick={() => changeTab("import")}
        >
          Import ADIF
        </button>
        <button
          type="button"
          className={tab === "backup" ? "selected" : ""}
          onClick={() => changeTab("backup")}
        >
          Backup / Restore
        </button>
        <button
          type="button"
          className={tab === "cabrillo" ? "selected" : ""}
          onClick={() => changeTab("cabrillo")}
        >
          Cabrillo
        </button>
      </div>
      {tab === "cabrillo" && <CabrilloExporter contacts={contacts} onImport={onImport} />}
      {tab === "backup" && (
        <BackupWorkbench contacts={contacts} onRestore={onBackupRestore} />
      )}
      {tab !== "cabrillo" && tab !== "backup" && (
        <section className="panel workbench-panel">
          {tab === "export" ? (
            <>
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">EXPORT PREFLIGHT</p>
                  <h2>ADIF preview</h2>
                </div>
                <span className="live-label">
                  <i />
                  {contacts.length === 1
                    ? "1 RECORD"
                    : `${contacts.length} RECORDS`}
                </span>
              </div>
              <div className="workbench-body">
                <p className="workbench-intro">
                  This is the complete ADI payload generated from your local
                  logbook. Unknown fields retained from imports remain in the
                  output.
                </p>
                <label>
                  ADIF export preview
                  <textarea
                    aria-label="ADIF export preview"
                    className="adif-editor"
                    readOnly
                    spellCheck={false}
                    value={output}
                  />
                </label>
                <div className="workbench-actions">
                  <a
                    className="primary-button download-button"
                    href={`data:text/plain;charset=utf-8,${encodeURIComponent(output)}`}
                    download="gridline.adi"
                  >
                    Download .adi
                  </a>
                  <span>
                    ADIF 3.1.8 · UTC ·{" "}
                    {contacts.length === 1
                      ? "1 QSO"
                      : `${contacts.length} QSOs`}
                  </span>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">IMPORT DRY RUN</p>
                  <h2>Inspect before you commit</h2>
                </div>
                <span className="live-label">
                  <i />
                  LOCAL ONLY
                </span>
              </div>
              <div className="workbench-body">
                <p className="workbench-intro">
                  Choose a local ADIF file or paste an ADI payload. Gridline
                  skips exact duplicates and preserves unfamiliar declared
                  fields. Nothing enters your logbook until you preview and
                  import it.
                </p>
                <div className="file-read-control">
                  <label>
                    ADIF file
                    <input
                      aria-label="ADIF file input"
                      type="file"
                      accept=".adi,.adif"
                      ref={fileInput}
                      onChange={selectFile}
                    />
                  </label>
                  <button
                    type="button"
                    className="secondary-button file-clear-button"
                    disabled={!source && !fileName && !fileLoading && !error}
                    onClick={clearPayload}
                  >
                    Clear payload
                  </button>
                  <p role="status">
                    {fileLoading ? (
                      "Reading local file…"
                    ) : fileName ? (
                      <>
                        <strong>{fileName}</strong> staged locally. Preview
                        before importing.
                      </>
                    ) : (
                      "Up to 2 MiB. Read in your browser, not uploaded to a server."
                    )}
                  </p>
                </div>
                <label>
                  ADIF import input
                  <textarea
                    aria-label="ADIF import input"
                    className="adif-editor"
                    spellCheck={false}
                    placeholder="Paste ADIF records here, including <EOR> after each QSO…"
                    value={source}
                    onChange={editSource}
                  />
                </label>
                {error && (
                  <p className="error-message" role="alert">
                    {error}
                  </p>
                )}
                {preview && (
                  <div className="import-summary" role="status">
                    <strong>{`${preview.newRecords.length} ${preview.newRecords.length === 1 ? "new contact" : "new contacts"}`}</strong>
                    <span>{`${preview.total} parsed · ${preview.duplicates} ${preview.duplicates === 1 ? "duplicate" : "duplicates"} skipped`}</span>
                  </div>
                )}
                {message && (
                  <p className="success-message" role="status">
                    {message}
                  </p>
                )}
                <div className="workbench-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={previewImport}
                    disabled={fileLoading}
                  >
                    Preview import
                  </button>
                  <button
                    type="button"
                    className="primary-button"
                    disabled={!preview || preview.newRecords.length === 0}
                    onClick={importRecords}
                  >
                    {preview
                      ? `Import ${preview.newRecords.length} ${preview.newRecords.length === 1 ? "contact" : "contacts"}`
                      : "Import contacts"}
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      )}
    </section>
  );
}
