export type WorkspaceView = 'logbook' | 'statistics' | 'interchange' | 'map' | 'cw';

const views = [
  { id: 'logbook', label: 'Logbook', mobile: 'Logbook', icon: '⌁' },
  { id: 'statistics', label: 'Statistics', mobile: 'Stats', icon: '≋' },
  { id: 'interchange', label: 'Import / Export', mobile: 'Files', icon: '⇄' },
  { id: 'map', label: 'Grid map', mobile: 'Map', icon: '◎' },
  { id: 'cw', label: 'CW', mobile: 'CW', icon: '·−' },
] as const;

export default function WorkspaceNavigation({ variant, activeView, contactCount, onSelect }: {
  variant: 'sidebar' | 'mobile';
  activeView: WorkspaceView;
  contactCount: number;
  onSelect: (view: WorkspaceView) => void;
}) {
  const mobile = variant === 'mobile';
  return <nav className={mobile ? 'mobile-workspace' : 'workspace-navigation'} aria-label={mobile ? 'Mobile workspace' : 'Workspace'}>
    {views.map(view => mobile ? <button
      type="button" key={view.id} data-view={view.id} aria-label={view.mobile}
      className={activeView === view.id ? 'active' : undefined}
      aria-current={activeView === view.id ? 'page' : undefined}
      onClick={() => onSelect(view.id)}
    >{view.mobile}</button> : <button
      type="button" key={view.id} data-view={view.id}
      aria-label={view.id === 'cw' ? 'CW practice' : undefined}
      title={view.id === 'cw' ? 'CW / Morse practice' : undefined}
      className={`nav-item ${activeView === view.id ? 'active' : ''}`}
      aria-current={activeView === view.id ? 'page' : undefined}
      onClick={() => onSelect(view.id)}
    ><span aria-hidden="true">{view.icon}</span>{view.label}<small>{view.id === 'logbook' ? contactCount : view.id === 'statistics' ? 'LOCAL' : view.id === 'interchange' ? 'FILES' : view.id === 'cw' ? 'TONE' : 'SVG'}</small></button>)}
  </nav>;
}
