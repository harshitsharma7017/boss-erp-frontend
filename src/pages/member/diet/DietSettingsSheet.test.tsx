import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DietDay } from '@contract';
import { mockFetch } from '../../../test/render';
import { DietSettingsSheet } from './DietSettingsSheet';
import { csrf, day, lastBody, renderWithClient } from './dietFixtures';

const goalsOut = {
  kcal: 2400,
  proteinG: 150,
  carbsG: 250,
  fatG: 70,
  isDefault: false,
  macroKcal: 2230,
};

function setup(
  d: DietDay = day(),
  extra: Record<string, () => { status?: number; body: unknown }> = {},
) {
  const f = mockFetch({
    ...csrf,
    'PUT /api/diet/goals': () => ({ body: goalsOut }),
    'POST /api/diet/consent': () => ({ body: { ...d.ai, consented: true } }),
    'DELETE /api/diet/consent': () => ({ body: { ...d.ai, consented: false } }),
    ...extra,
  });
  renderWithClient(<DietSettingsSheet open day={d} onClose={vi.fn()} />);
  return f;
}
afterEach(() => vi.restoreAllMocks());

describe('DietSettingsSheet: goals', () => {
  it('starts from the current goals and shows the macro kcal from the server', () => {
    setup();
    expect(screen.getByLabelText('Calories (kcal)')).toHaveValue('2000');
    expect(screen.getByLabelText('Protein (g)')).toHaveValue('120');
    expect(screen.getByText('Your macros add up to 1983 kcal')).toBeVisible();
  });

  it('saves the four goals with a PUT', async () => {
    const user = userEvent.setup();
    const f = setup();
    for (const [label, v] of [
      ['Calories (kcal)', '2400'],
      ['Protein (g)', '150'],
      ['Carbs (g)', '250'],
      ['Fat (g)', '70'],
    ] as const) {
      await user.clear(screen.getByLabelText(label));
      await user.type(screen.getByLabelText(label), v);
    }
    await user.click(screen.getByRole('button', { name: 'Save goals' }));
    expect(await screen.findByText('Goals saved')).toBeVisible();
    expect(lastBody(f, 'PUT', '/api/diet/goals')).toEqual({
      kcal: 2400,
      proteinG: 150,
      carbsG: 250,
      fatG: 70,
    });
  });

  it('refuses values outside the bounds and sends nothing', async () => {
    const user = userEvent.setup();
    const f = setup();
    await user.clear(screen.getByLabelText('Calories (kcal)'));
    await user.type(screen.getByLabelText('Calories (kcal)'), '500');
    await user.clear(screen.getByLabelText('Fat (g)'));
    await user.type(screen.getByLabelText('Fat (g)'), '9');
    await user.click(screen.getByRole('button', { name: 'Save goals' }));
    expect(screen.getByText('Enter a number from 1000 to 5000')).toBeVisible();
    expect(screen.getByText('Enter a number from 10 to 250')).toBeVisible();
    expect(screen.getByLabelText('Calories (kcal)')).toHaveAttribute('aria-invalid', 'true');
    expect(lastBody(f, 'PUT', '/api/diet/goals')).toBeUndefined();
  });

  it('fills in the suggested values', async () => {
    const user = userEvent.setup();
    setup(
      day({
        goals: {
          ...day().goals,
          kcal: 2600,
          proteinG: 160,
          carbsG: 300,
          fatG: 80,
          isDefault: false,
        },
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Use suggested values' }));
    expect(screen.getByLabelText('Calories (kcal)')).toHaveValue('2000');
    expect(screen.getByLabelText('Protein (g)')).toHaveValue('120');
    expect(screen.getByLabelText('Carbs (g)')).toHaveValue('225');
    expect(screen.getByLabelText('Fat (g)')).toHaveValue('67');
  });
});

describe('DietSettingsSheet: photo estimates', () => {
  it('turning off asks first, then withdraws consent with a DELETE', async () => {
    const user = userEvent.setup();
    const f = setup();
    const sw = screen.getByRole('switch', { name: 'Photo meal estimates' });
    expect(sw).toBeChecked();
    expect(screen.getByText('On. Your meal photos are kept for 30 days.')).toBeVisible();
    await user.click(sw);
    const ask = screen.getByRole('group', { name: 'Photo estimates' });
    expect(
      within(ask).getByText(/Your meal photos will be deleted. Your meal entries stay\./),
    ).toBeVisible();
    expect(f).not.toHaveBeenCalledWith(
      '/api/diet/consent',
      expect.objectContaining({ method: 'DELETE' }),
    );
    await user.click(within(ask).getByRole('button', { name: 'Turn off' }));
    await waitFor(() =>
      expect(f).toHaveBeenCalledWith(
        '/api/diet/consent',
        expect.objectContaining({ method: 'DELETE' }),
      ),
    );
  });

  it('Keep it leaves the switch on and sends nothing', async () => {
    const user = userEvent.setup();
    const f = setup();
    await user.click(screen.getByRole('switch'));
    await user.click(screen.getByRole('button', { name: 'Keep it' }));
    expect(screen.getByRole('switch')).toBeChecked();
    expect(f).not.toHaveBeenCalledWith(
      '/api/diet/consent',
      expect.objectContaining({ method: 'DELETE' }),
    );
  });

  it('turning on shows the consent text and sends the version on Agree', async () => {
    const user = userEvent.setup();
    const f = setup(day({ ai: { ...day().ai, consented: false } }));
    await user.click(screen.getByRole('switch'));
    const dialog = await screen.findByRole('dialog', { name: 'Photo meal estimates' });
    await user.click(within(dialog).getByRole('button', { name: 'Agree and continue' }));
    await waitFor(() =>
      expect(lastBody(f, 'POST', '/api/diet/consent')).toEqual({ version: 'diet-ai-v1' }),
    );
  });

  it.each([
    ['off', { mode: 'off' as const }],
    ['not eligible', { eligible: false, reason: 'under_18' as const }],
  ])('hides the switch when estimates are %s', (_n, ai) => {
    setup(day({ ai: { ...day().ai, ...ai } }));
    expect(screen.queryByRole('switch')).toBeNull();
  });
});
