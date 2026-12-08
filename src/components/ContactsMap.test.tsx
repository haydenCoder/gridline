import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  distanceBetweenLocatorsKm,
  initialBearingBetweenLocators,
  maidenheadCenter,
} from '../domain/grid';
import type { QsoRecord } from '../domain/qso';
import ContactsMap from './ContactsMap';

function contact(overrides: Partial<QsoRecord> = {}): QsoRecord {
  return {
    id: 'qso-1',
    callsign: 'W1AW',
    timestamp: '2026-01-01T00:00:00Z',
    frequencyMHz: 14.074,
    mode: 'FT8',
    grid: 'FN42',
    rstSent: '-05',
    rstReceived: '-07',
    ...overrides,
  };
}

describe('ContactsMap', () => {
  it.each(['FN42', 'FN42as'])('renders an accurately positioned marker for %s', (grid) => {
    render(<ContactsMap contacts={[contact({ grid })]} homeLocator="EM12" />);

    const normalizedGrid = grid.toUpperCase();
    const marker = screen.getByRole('img', { name: `W1AW, grid ${normalizedGrid}` });
    const circle = marker.querySelector('circle');
    const center = maidenheadCenter(normalizedGrid);

    expect(circle).not.toBeNull();
    expect(Number(circle?.getAttribute('cx'))).toBeCloseTo((center.longitude + 180) / 360 * 1000, 6);
    expect(Number(circle?.getAttribute('cy'))).toBeCloseTo((90 - center.latitude) / 180 * 500, 6);
  });

  it('omits invalid locators while retaining valid contact markers', () => {
    render(
      <ContactsMap
        contacts={[
          contact(),
          contact({ id: 'qso-2', callsign: 'EMPTY', grid: '  ' }),
          contact({ id: 'qso-3', callsign: 'BADGRID', grid: 'FN4299' }),
          contact({ id: 'qso-4', callsign: 'BADFIELD', grid: 'ZZ42' }),
        ]}
        homeLocator="EM12"
      />,
    );

    expect(screen.getByRole('img', { name: 'W1AW, grid FN42' })).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /EMPTY|BADGRID|BADFIELD/ })).not.toBeInTheDocument();
  });

  it('exposes a labelled schematic map with longitude and latitude graticules', () => {
    const { container } = render(<ContactsMap contacts={[]} homeLocator="EM12" />);

    const map = screen.getByRole('img', { name: /schematic equirectangular contacts map/i });
    expect(map).toHaveAccessibleDescription(/longitude.*latitude.*without a geographic basemap/i);
    expect(screen.getByText('SCHEMATIC GRID MAP')).toBeInTheDocument();

    const graticule = container.querySelector('.contacts-map__graticule');
    expect(graticule?.querySelectorAll('[data-longitude]')).toHaveLength(11);
    expect(graticule?.querySelectorAll('[data-latitude]')).toHaveLength(5);
  });

  it('describes each great-circle route with distance and initial bearing', () => {
    const { container } = render(<ContactsMap contacts={[contact()]} homeLocator="EM12" />);
    const distance = Math.round(distanceBetweenLocatorsKm('EM12', 'FN42'));
    const bearing = Math.round(initialBearingBetweenLocators('EM12', 'FN42'));

    const route = container.querySelector('path[data-contact-id="qso-1"]');
    expect(route).toHaveClass('contacts-map__route');
    expect(route?.getAttribute('d')?.split('L')).toHaveLength(65);

    const summary = screen.getByRole('listitem');
    expect(summary).toHaveTextContent('W1AW · FN42');
    expect(summary).toHaveTextContent(`${distance} km`);
    expect(summary).toHaveTextContent(`${bearing}° initial bearing`);
  });
});
