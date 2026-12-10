import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import axe from 'axe-core';
import App from './App';

describe('Automated semantic and ARIA accessibility', () => {
  beforeEach(() => localStorage.clear());

  it('finds no axe violations in the main workspaces', async () => {
    render(<App />);
    const results = await axe.run(document.body, {
      rules: { 'color-contrast': { enabled: false } }, // jsdom cannot calculate painted colors.
    });
    expect(results.violations.map(item => ({
      id: item.id,
      impact: item.impact,
      description: item.description,
      elements: item.nodes.map(node => node.target),
    }))).toEqual([]);
  });

  it('checks the statistics, export, map, CW and editing views too', async () => {
    render(<App />);
    const violations = [];
    for (const view of ['statistics', 'interchange', 'map', 'cw']) {
      fireEvent.click(document.querySelector(`button[data-view="${view}"]`)!);
      const results = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } });
      violations.push(...results.violations.map(item => `${view}: ${item.id}: ${item.nodes.map(node => node.target).join(', ')}`));
    }
    expect(violations).toEqual([]);
  });
});
