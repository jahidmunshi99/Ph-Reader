/**
 * @file A failure while drawing leaves a message with a way out, not an empty window.
 */
import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { CrashBoundary } from './CrashScreen.jsx';

it('says that the app stopped and offers to start again', () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const Broken = () => {
    throw new Error('boom');
  };
  render(
    <CrashBoundary>
      <Broken />
    </CrashBoundary>,
  );
  expect(screen.getByRole('alert')).toHaveTextContent('Ph Reader stopped working');
  expect(screen.getByRole('button', { name: 'Start again' })).toBeEnabled();
  expect(log).toHaveBeenCalled();
  log.mockRestore();
});
