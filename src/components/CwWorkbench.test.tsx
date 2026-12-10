import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import CwWorkbench from './CwWorkbench';
import { mockAudioContext } from '../test/audioContextMock';

describe('CW practice workbench', () => {
  it('renders supported text and prosigns without creating audio on mount', () => {
    const createAudioContext = vi.fn();
    render(<CwWorkbench createAudioContext={createAudioContext} />);
    expect(screen.getByRole('heading', { name: 'CW practice' })).toBeInTheDocument();
    expect(screen.getByLabelText('Speed (WPM)')).toHaveValue(20);
    fireEvent.change(screen.getByLabelText('CW text'), { target: { value: '<AR> <SK>' } });
    const preview = screen.getByRole('list', { name: 'Morse code pattern' });
    expect(within(preview).getByText('<AR>')).toBeInTheDocument();
    expect(within(preview).getByText('<SK>')).toBeInTheDocument();
    expect(screen.getByTestId('cw-duration')).toHaveTextContent('2.52 s');
    expect(createAudioContext).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('CW text'), { target: { value: '%' } });
    expect(screen.getByRole('alert')).toHaveTextContent(/unsupported/i);
    expect(screen.getByRole('button', { name: 'Play CW' })).toBeDisabled();
  });

  it('starts only on command and stops and closes its playback resources', async () => {
    const audio = mockAudioContext('suspended');
    render(<CwWorkbench createAudioContext={() => audio.context} />);
    fireEvent.click(screen.getByRole('button', { name: 'Play CW' }));
    expect(await screen.findByText('Playing locally')).toBeInTheDocument();
    expect(audio.context.resume).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Stop playback' }));
    expect(screen.getByText('Stopped')).toBeInTheDocument();
    expect(audio.oscillator.stop).toHaveBeenCalled();
    expect(audio.context.close).toHaveBeenCalled();
  });

  it('shows a recoverable error when browser audio cannot start', async () => {
    render(<CwWorkbench createAudioContext={() => { throw new Error('Web Audio unavailable'); }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Play CW' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Web Audio unavailable');
    expect(screen.getByRole('button', { name: 'Play CW' })).toBeEnabled();
  });
});
