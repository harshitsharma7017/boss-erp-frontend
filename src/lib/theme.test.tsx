import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import '../i18n';
import { ThemeToggle } from '../components/ui/ThemeToggle';
import { getTheme, setTheme } from './theme';

beforeEach(() => {
  document.documentElement.removeAttribute('data-theme');
  localStorage.clear();
});

describe('theme', () => {
  it('is dark gold by default', () => {
    expect(getTheme()).toBe('dark');
  });

  it('ignores the old v2 `theme` key', () => {
    localStorage.setItem('theme', 'light');
    expect(getTheme()).toBe('dark');
  });

  it('toggles to light, sets data-theme and remembers the choice under boss-theme', async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);
    await user.click(screen.getByRole('button', { name: 'Switch to light mode' }));
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    expect(localStorage.getItem('boss-theme')).toBe('light');
    await user.click(screen.getByRole('button', { name: 'Switch to dark mode' }));
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(localStorage.getItem('boss-theme')).toBe('dark');
  });

  it('keeps the obsidian browser chrome colour in both themes', () => {
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.append(meta);
    setTheme('light');
    expect(meta.content).toBe('#0B0A09');
    setTheme('dark');
    expect(meta.content).toBe('#0B0A09');
    meta.remove();
  });
});
