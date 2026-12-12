import { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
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

  describe('clicking outside', () => {
    const IN = { clientX: 150, clientY: 150 };
    const OUT = { clientX: 20, clientY: 20 };
    async function openSheet() {
      const user = userEvent.setup();
      render(<Demo />);
      const opener = screen.getByRole('button', { name: 'Open' });
      await user.click(opener);
      const dialog = screen.getByRole('dialog', { name: 'Pick a shift' });
      // jsdom has no layout: the sheet covers 100..300 on both axes.
      vi.spyOn(dialog, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 100, 200, 200));
      return { user, opener, dialog, inside: screen.getByRole('button', { name: 'Inside' }) };
    }

    it('closes on a press and release on the backdrop, and returns focus', async () => {
      const { user, opener, dialog } = await openSheet();
      await user.pointer({ keys: '[MouseLeft]', target: dialog, coords: OUT });
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(opener).toHaveFocus();
    });

    it('stays open on a click on its own padding or content', async () => {
      const { user, dialog, inside } = await openSheet();
      await user.pointer({ keys: '[MouseLeft]', target: dialog, coords: IN });
      await user.pointer({ keys: '[MouseLeft]', target: inside, coords: IN });
      expect(dialog).toBeVisible();
    });

    it('stays open when a drag starts inside and ends on the backdrop, or the reverse', async () => {
      const { dialog, inside } = await openSheet();
      // The browser sends the click of such a drag to the common ancestor: the dialog.
      fireEvent.pointerDown(inside, IN);
      fireEvent.click(dialog, OUT);
      expect(dialog).toBeVisible();
      fireEvent.pointerDown(dialog, OUT);
      fireEvent.click(dialog, IN);
      expect(dialog).toBeVisible();
    });
  });

  it('stays open when a sheet nested inside it closes', () => {
    const outer = vi.fn();
    const inner = vi.fn();
    render(
      <Sheet open onClose={outer} title="Outer">
        <Sheet open onClose={inner} title="Inner">
          text
        </Sheet>
      </Sheet>,
    );
    act(() => screen.getByRole<HTMLDialogElement>('dialog', { name: 'Inner' }).close());
    expect(inner).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalled();
  });
});
