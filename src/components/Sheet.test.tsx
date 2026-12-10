import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Sheet } from './Sheet';

function Demo() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Pick a shift">
        <button type="button">Inside</button>
      </Sheet>
    </>
  );
}

describe('Sheet', () => {
  it('shows content when opened and returns focus to the opener when closed', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    expect(screen.queryByText('Inside')).toBeNull();
    const opener = screen.getByRole('button', { name: 'Open' });
    await user.click(opener);
    expect(screen.getByRole('dialog', { name: 'Pick a shift' })).toBeInTheDocument();
    // A native <dialog> closes on Escape by calling close(); jsdom does not do that itself.
    document.querySelector('dialog')!.close();
    await Promise.resolve();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(opener).toHaveFocus();
  });
});
