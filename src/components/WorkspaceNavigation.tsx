export type WorkspaceView =
  "logbook" | "statistics" | "interchange" | "map" | "cw";

const views = [
  { id: "logbook", label: "Logbook", mobile: "Logbook" },
  { id: "statistics", label: "Statistics", mobile: "Stats" },
  { id: "interchange", label: "Import / Export", mobile: "Files" },
  { id: "map", label: "Grid map", mobile: "Map" },
  { id: "cw", label: "CW", mobile: "CW" },
] as const;

export default function WorkspaceNavigation({
  variant,
  activeView,
  contactCount,
  onSelect,
}: {
  variant: "sidebar" | "mobile";
  activeView: WorkspaceView;
  contactCount: number;
  onSelect: (view: WorkspaceView) => void;
}) {
  const mobile = variant === "mobile";
  return (
    <nav
      className={mobile ? "mobile-workspace" : "workspace-navigation"}
      aria-label={mobile ? "Mobile workspace" : "Workspace"}
    >
      {views.map((view) =>
        mobile ? (
          <button
            type="button"
            key={view.id}
            data-view={view.id}
            aria-label={view.mobile}
            className={activeView === view.id ? "active" : undefined}
            aria-current={activeView === view.id ? "page" : undefined}
            onClick={() => onSelect(view.id)}
          >
            {view.mobile}
          </button>
        ) : (
          <button
            type="button"
            key={view.id}
            data-view={view.id}
            aria-label={view.id === "cw" ? "CW practice" : undefined}
            title={view.id === "cw" ? "CW / Morse practice" : undefined}
            className={`nav-item ${activeView === view.id ? "active" : ""}`}
            aria-current={activeView === view.id ? "page" : undefined}
            onClick={() => onSelect(view.id)}
          >
            {view.label}
            {view.id === "logbook" && <small>{contactCount}</small>}
          </button>
        ),
      )}
    </nav>
  );
}
