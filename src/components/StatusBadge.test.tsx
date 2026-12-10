import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '../i18n';
import { StatusBadge, type BadgeStatus } from './StatusBadge';

describe('StatusBadge', () => {
  it.each([
    ['pending', 'Pending'],
    ['approved', 'Approved'],
    ['declined', 'Declined'],
    ['cancelled', 'Cancelled'],
    ['on_time', 'On time'],
    ['late', 'Late'],
    ['missed', 'Missed'],
    ['not_yet', 'Not yet'],
  ] as [BadgeStatus, string][])('shows %s as text', (status, label) => {
    render(<StatusBadge status={status} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });
});
