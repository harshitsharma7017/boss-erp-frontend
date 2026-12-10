import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import '../i18n';
import { ThemeToggle } from '../components/ui/ThemeToggle';
import { getTheme, setTheme } from './theme';

beforeEach(() => {
  localStorage.clear();
  setTheme('light');
  localStorage.clear();
});

describe('theme', () => {
  it('is light by default', () => {
    expect(getTheme()).toBe('light');
  });

  it('toggles to dark, sets data-theme and remembers the choice client-side only', async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);
    await user.click(screen.getByRole('button', { name: 'Switch to dark mode' }));
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(localStorage.getItem('theme')).toBe('dark');
    await user.click(screen.getByRole('button', { name: 'Switch to light mode' }));
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    expect(localStorage.getItem('theme')).toBe('light');
  });
});
