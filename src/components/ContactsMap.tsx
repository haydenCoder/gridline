import { useId } from 'react';
import { distanceBetweenLocatorsKm, initialBearingBetweenLocators, isValidMaidenheadLocator, maidenheadCenter } from '../domain/grid';
import type { Coordinates } from '../domain/grid';
import type { QsoRecord } from '../domain/qso';
import './ContactsMap.css';

const MAP_WIDTH = 1000;
const MAP_HEIGHT = 500;
const ROUTE_POINT_COUNT = 65;
const GRATICULE_LONGITUDES = Array.from({ length: 11 }, (_, index) => (index - 5) * 30);
const GRATICULE_LATITUDES = [-60, -30, 0, 30, 60];

export interface ContactsMapProps {
  contacts: QsoRecord[];
  homeLocator: string;
}

function project({ latitude, longitude }: Coordinates) {
  return {
    x: (longitude + 180) / 360 * MAP_WIDTH,
    y: (90 - latitude) / 180 * MAP_HEIGHT,
  };
}

function cartesian({ latitude, longitude }: Coordinates) {
  const lat = latitude * Math.PI / 180;
  const lon = longitude * Math.PI / 180;
  return [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
}

function greatCirclePath(homeLocator: string, contactLocator: string) {
  const start = cartesian(maidenheadCenter(homeLocator));
  const end = cartesian(maidenheadCenter(contactLocator));
  const dot = Math.max(-1, Math.min(1, start[0] * end[0] + start[1] * end[1] + start[2] * end[2]));
  const angle = Math.acos(dot);
  const sinAngle = Math.sin(angle);

  if (angle < 1e-10) {
    const point = project(maidenheadCenter(homeLocator));
    return `M${point.x},${point.y}`;
  }

  return Array.from({ length: ROUTE_POINT_COUNT }, (_, index) => {
    const progress = index / (ROUTE_POINT_COUNT - 1);
    const startWeight = Math.sin((1 - progress) * angle) / sinAngle;
    const endWeight = Math.sin(progress * angle) / sinAngle;
    const x = startWeight * start[0] + endWeight * end[0];
    const y = startWeight * start[1] + endWeight * end[1];
    const z = startWeight * start[2] + endWeight * end[2];
    const latitude = Math.atan2(z, Math.hypot(x, y)) * 180 / Math.PI;
    const longitude = Math.atan2(y, x) * 180 / Math.PI;
    const point = project({ latitude, longitude });
    return `${index === 0 ? 'M' : 'L'}${point.x.toFixed(3)},${point.y.toFixed(3)}`;
  }).join(' ');
}

export default function ContactsMap({ contacts, homeLocator }: ContactsMapProps) {
  const titleId = useId();
  const descriptionId = useId();
  const homeGrid = homeLocator.trim().toUpperCase();
  const hasHome = isValidMaidenheadLocator(homeGrid);
  const homePoint = hasHome ? project(maidenheadCenter(homeGrid)) : null;
  const plottedContacts = contacts.flatMap((contact) => {
    const grid = contact.grid.trim().toUpperCase();
    if (!isValidMaidenheadLocator(grid)) return [];

    return [{ contact, grid, point: project(maidenheadCenter(grid)) }];
  });

  return (
    <section className="contacts-map">
      <span className="contacts-map__badge">SCHEMATIC GRID MAP</span>
      <svg
        className="contacts-map__canvas"
        viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
        role="img"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
      >
        <title id={titleId}>Schematic equirectangular contacts map</title>
        <desc id={descriptionId}>
          Longitude and latitude graticule with grid-center positions and great-circle routes, without a geographic basemap.
        </desc>
        <rect className="contacts-map__ocean" width={MAP_WIDTH} height={MAP_HEIGHT} />
        <g className="contacts-map__graticule" aria-hidden="true">
          {GRATICULE_LONGITUDES.map((longitude) => {
            const point = project({ longitude, latitude: 0 });
            return (
              <g key={longitude}>
                <line data-longitude={longitude} x1={point.x} x2={point.x} y1={0} y2={MAP_HEIGHT} />
                <text x={point.x} y={MAP_HEIGHT - 10} textAnchor="middle">
                  {longitude === 0 ? '0°' : `${Math.abs(longitude)}°${longitude < 0 ? 'W' : 'E'}`}
                </text>
              </g>
            );
          })}
          {GRATICULE_LATITUDES.map((latitude) => {
            const point = project({ longitude: 0, latitude });
            return (
              <g key={latitude}>
                <line data-latitude={latitude} x1={0} x2={MAP_WIDTH} y1={point.y} y2={point.y} />
                <text x={10} y={point.y - 8}>
                  {latitude === 0 ? '0°' : `${Math.abs(latitude)}°${latitude < 0 ? 'S' : 'N'}`}
                </text>
              </g>
            );
          })}
        </g>
        {hasHome && plottedContacts.map(({ contact, grid }) => (
          <path
            key={`route-${contact.id}`}
            className="contacts-map__route"
            data-contact-id={contact.id}
            d={greatCirclePath(homeGrid, grid)}
          />
        ))}
        {homePoint && (
          <g className="contacts-map__home" role="img" aria-label={`Home station, grid ${homeGrid}`}>
            <circle cx={homePoint.x} cy={homePoint.y} r={9} />
            <text x={homePoint.x + 14} y={homePoint.y - 12}>HOME · {homeGrid}</text>
          </g>
        )}
        {plottedContacts.map(({ contact, grid, point }) => (
          <g className="contacts-map__marker" key={contact.id} role="img" aria-label={`${contact.callsign}, grid ${grid}`}>
            <circle cx={point.x} cy={point.y} r={8} />
            <text x={point.x + 13} y={point.y + 24}>{contact.callsign}</text>
          </g>
        ))}
      </svg>
      {hasHome ? (
        <ul className="contacts-map__routes">
          {plottedContacts.map(({ contact, grid }) => {
            const distance = Math.round(distanceBetweenLocatorsKm(homeGrid, grid));
            const bearing = Math.round(initialBearingBetweenLocators(homeGrid, grid));
            return (
              <li key={`summary-${contact.id}`}>
                <strong>{contact.callsign} · {grid}</strong>
                <span>{distance} km · {bearing}° initial bearing</span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="contacts-map__hint">Set a valid home grid to draw great-circle routes.</p>
      )}
    </section>
  );
}
