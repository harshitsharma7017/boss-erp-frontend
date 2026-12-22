import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import '../../i18n';
import { PreviewActionButton } from './PreviewActionSheet';
import { SampleTag } from './SampleTag';

describe('SampleTag', () => {
  it('says it in words', () => {
    render(<SampleTag />);
    expect(screen.getByText('Sample data')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});

describe('PreviewActionButton', () => {
  it('keeps its label, opens "Not sent" with what the button will do, and returns focus', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    render(<PreviewActionButton what="open WhatsApp">Send on WhatsApp</PreviewActionButton>);
    const opener = screen.getByRole('button', { name: 'Send on WhatsApp' });
    await user.click(opener);
    const dialog = screen.getByRole('dialog', { name: 'Not sent' });
    expect(dialog).toHaveTextContent(
      'This is a preview. Nothing was sent and no call was made. When this is live, this button will open WhatsApp.',
    );
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog', { name: 'Not sent' })).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
    expect(fetchSpy).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
