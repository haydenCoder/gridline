import type { LogbookStats } from "../domain/stats";
import "./StatsPanel.css";

const plural = (count: number, noun: string) =>
  `${count} ${noun}${count === 1 ? "" : "s"}`;

export default function StatsPanel({
  stats,
  onInspectGrid,
  onStartLogging,
}: {
  stats: LogbookStats;
  onInspectGrid: (grid: string) => void;
  onStartLogging: () => void;
}) {
  const maxBandCount = Math.max(1, ...stats.bands.map((band) => band.count));
  return (
    <section className="statistics-page" aria-labelledby="statistics-title">
      <div className="page-heading">
        <div>
          <p className="eyebrow">LOGBOOK / STATISTICS</p>
          <h1 id="statistics-title">Statistics</h1>
          <p className="page-description">
            Totals from the QSOs saved in this browser. Band and grid details
            come from your entries, not a live receiver.
          </p>
        </div>
      </div>
      <div
        className="analysis-metrics"
        role="group"
        aria-label="Overall logbook statistics"
      >
        <article>
          <span>CONTACTS</span>
          <strong>{plural(stats.totals.qsos, "QSO")}</strong>
          <small>all local records</small>
        </article>
        <article>
          <span>UNIQUE STATIONS</span>
          <strong>{stats.totals.callsigns}</strong>
          <small>normalized callsigns</small>
        </article>
        <article>
          <span>WORKED FIELDS</span>
          <strong>{stats.totals.grids}</strong>
          <small>four-character Maidenhead squares</small>
        </article>
        <article>
          <span>RECOGNISED BANDS</span>
          <strong>{stats.totals.bands}</strong>
          <small>{`${stats.unmappedCount} ${stats.unmappedCount === 1 ? "unmapped frequency" : "unmapped frequencies"}`}</small>
        </article>
      </div>
      <div className="analysis-columns">
        <section
          className="panel band-panel"
          aria-labelledby="band-activity-title"
        >
          <div className="panel-heading">
            <div>
              <p className="eyebrow">FREQUENCY DISTRIBUTION</p>
              <h2 id="band-activity-title">Band activity</h2>
            </div>
            <span className="live-label">
              <i />
              LOCAL
            </span>
          </div>
          {stats.bands.length === 0 ? (
            <div className="empty-analysis">
              <h3>No band activity yet.</h3>
              <p>Your band and mode totals will appear after your first QSO.</p>
              <button
                className="primary-button action-button"
                type="button"
                onClick={onStartLogging}
              >
                Log a contact
              </button>
            </div>
          ) : (
            <div className="band-activity">
              {stats.bands.map((group) => (
                <article
                  className="band-row"
                  data-band={group.band}
                  key={group.band}
                >
                  <strong>{group.band}</strong>
                  <div className="band-track" aria-hidden="true">
                    <span
                      style={{
                        width: `${(group.count / maxBandCount) * 100}%`,
                      }}
                    />
                  </div>
                  <span>{plural(group.count, "QSO")}</span>
                </article>
              ))}
              {stats.unmappedCount > 0 && (
                <p className="unknown-note">
                  {plural(stats.unmappedCount, "record")} outside the mapped
                  ranges. These remain in your log and ADIF exports.
                </p>
              )}
            </div>
          )}
        </section>
        <section className="panel mode-panel" aria-labelledby="mode-mix-title">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">OPERATING PREFERENCES</p>
              <h2 id="mode-mix-title">Mode mix</h2>
            </div>
          </div>
          {stats.modes.length === 0 ? (
            <p className="no-data-note">No modes to chart yet.</p>
          ) : (
            <ul className="mode-list">
              {stats.modes.map((group) => (
                <li key={group.mode}>
                  <strong>{group.mode}</strong>
                  <span>{plural(group.count, "QSO")}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="band-caveat">
            Band names are derived from conventional frequency envelopes for
            analysis only. Allocations vary by region and licence. This is not
            guidance for transmitting.
          </p>
        </section>
      </div>
      <section
        className="panel worked-panel"
        aria-labelledby="worked-grid-title"
      >
        <div className="panel-heading">
          <div>
            <p className="eyebrow">MAIDENHEAD COVERAGE</p>
            <h2 id="worked-grid-title">Worked grid fields</h2>
          </div>
          <span className="live-label">
            <i />
            {plural(stats.totals.grids, "grid")}
          </span>
        </div>
        {stats.workedGrids.length === 0 ? (
          <p className="no-data-note">
            Add a valid four- or six-character grid to a contact to see your
            coverage. Six-character locators are grouped into their
            four-character fields.
          </p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>GRID FIELD</th>
                  <th>QSOS</th>
                  <th>LATEST STATION</th>
                  <th>LAST CONTACT (UTC)</th>
                  <th>ACTION</th>
                </tr>
              </thead>
              <tbody>
                {stats.workedGrids.map((grid) => (
                  <tr key={grid.grid}>
                    <th scope="row">
                      <strong className="grid-name">{grid.grid}</strong>
                    </th>
                    <td>{grid.count}</td>
                    <td>
                      <strong className="callsign">{grid.lastStation}</strong>
                    </td>
                    <td>
                      <time dateTime={grid.lastTimestamp}>
                        {grid.lastTimestamp.replace("T", " ").slice(0, 16)} UTC
                      </time>
                    </td>
                    <td>
                      <button
                        className="grid-inspect"
                        type="button"
                        aria-label={`Inspect ${grid.grid}`}
                        onClick={() => onInspectGrid(grid.grid)}
                      >
                        View in log ↗
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  );
}
