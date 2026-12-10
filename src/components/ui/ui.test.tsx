import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { Zap } from 'lucide-react';
import '../../i18n';
import { initialsOf } from '../../lib/initials';
import { Badge, Button, CountBadge, IconButton, SegmentedTabs, StatCard, ThemeToggle } from '.';
import { useState } from 'react';

describe('ui primitives', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('renders buttons, link buttons and labelled icon buttons', () => {
    render(
      <MemoryRouter>
        <Button variant="primary" icon={Zap}>
          Go
        </Button>
        <Button to="/x">Link</Button>
        <IconButton icon={Zap} label="Zap it" />
      </MemoryRouter>,
    );
    expect(screen.getByRole('button', { name: 'Go' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Link' })).toHaveAttribute('href', '/x');
    expect(screen.getByRole('button', { name: 'Zap it' })).toBeInTheDocument();
  });

  it('shows status as text and hides a zero count', () => {
    const { container } = render(
      <>
        <Badge tone="success" dot>
          On floor
        </Badge>
        <CountBadge count={0} />
      </>,
    );
    expect(screen.getByText('On floor')).toBeInTheDocument();
    expect(container.querySelectorAll('span')).toHaveLength(2);
  });

  it('renders a stat card', () => {
    render(<StatCard label="Trainers" value="6 / 14" hint="14 active" alert />);
    expect(screen.getByText('Trainers')).toBeInTheDocument();
    expect(screen.getByText('6 / 14')).toBeInTheDocument();
  });

  it('segmented tabs select and move with arrow keys', async () => {
    function Demo() {
      const [v, setV] = useState('a');
      return (
        <SegmentedTabs
          label="Demo"
          value={v}
          onChange={setV}
          options={[
            { value: 'a', label: 'A' },
            { value: 'b', label: 'B' },
          ]}
        />
      );
    }
    render(<Demo />);
    expect(screen.getByRole('tab', { name: 'A' })).toHaveAttribute('aria-selected', 'true');
    await userEvent.click(screen.getByRole('tab', { name: 'B' }));
    expect(screen.getByRole('tab', { name: 'B' })).toHaveAttribute('aria-selected', 'true');
    screen.getByRole('tab', { name: 'B' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'A' })).toHaveAttribute('aria-selected', 'true');
  });

  it('theme toggle defaults dark, switches, persists and sets data-theme', async () => {
    render(<ThemeToggle />);
    await userEvent.click(screen.getByRole('button', { name: 'Switch to light theme' }));
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    expect(localStorage.getItem('theme')).toBe('light');
    await userEvent.click(screen.getByRole('button', { name: 'Switch to dark theme' }));
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  });

  it('builds initials from a name', () => {
    expect(initialsOf('Devon Brooks')).toBe('DB');
    expect(initialsOf('priya')).toBe('P');
  });
});
