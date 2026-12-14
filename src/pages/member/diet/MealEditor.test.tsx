import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { item, renderWithClient } from './dietFixtures';
import { MealEditor } from './MealEditor';

const setup = (items = [item()], onSave = vi.fn()) => {
  renderWithClient(
    <MealEditor initialItems={items} saveLabel="Save" saving={false} onSave={onSave} />,
  );
  return onSave;
};

describe('MealEditor', () => {
  it('names every item group and field, and shows a live total', () => {
    setup([
      item(),
      item({ name: 'Chai', portion: '', kcal: 80, proteinG: 2, carbsG: 12, fatG: 3 }),
    ]);
    const first = screen.getByRole('group', { name: 'Item 1: Poha' });
    expect(within(first).getByLabelText('Name')).toHaveValue('Poha');
    expect(within(first).getByLabelText('Portion (optional)')).toHaveValue('1 plate');
    for (const l of ['kcal', 'Protein g', 'Carbs g', 'Fat g']) {
      expect(within(first).getByLabelText(l)).toBeInTheDocument();
    }
    expect(screen.getByRole('group', { name: 'Item 2: Chai' })).toBeInTheDocument();
    expect(screen.getByText('Total: 350 kcal · protein 8 g · carbs 62 g · fat 8 g')).toBeVisible();
  });

  it('adds and removes items, and keeps the total in step', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole('button', { name: 'Add item' }));
    expect(screen.getAllByRole('group', { name: /^Item/ })).toHaveLength(2);
    const second = screen.getByRole('group', { name: 'Item 2' });
    await user.type(within(second).getByLabelText('kcal'), '100');
    expect(screen.getByText(/^Total: 370 kcal/)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Remove Poha' }));
    expect(screen.getAllByRole('group', { name: /^Item/ })).toHaveLength(1);
    expect(screen.getByText(/^Total: 100 kcal/)).toBeVisible();
  });

  it('stops at 20 items', async () => {
    const user = userEvent.setup();
    setup(Array.from({ length: 20 }, (_, i) => item({ name: `Item ${i}` })));
    expect(screen.getByRole('button', { name: 'Add item' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Remove Item 0' }));
    expect(screen.getByRole('button', { name: 'Add item' })).toBeEnabled();
  });

  it('shows the low-confidence chip and the label chip as text', () => {
    setup([item({ confidence: 'low' }), item({ name: 'Biscuit', fromLabel: true })]);
    expect(screen.getByText('Check this')).toBeVisible();
    expect(screen.getByText('From label')).toBeVisible();
  });

  it('rejects a missing name, a missing kcal and out-of-range numbers, without saving', async () => {
    const user = userEvent.setup();
    const onSave = setup([item({ name: '', kcal: 0 })]);
    const group = screen.getByRole('group', { name: 'Item 1' });
    await user.clear(within(group).getByLabelText('kcal'));
    await user.type(within(group).getByLabelText('Fat g'), '301');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByText('Give this item a name')).toBeVisible();
    expect(within(group).getByLabelText('kcal')).toHaveAttribute('aria-invalid', 'true');
    expect(within(group).getByLabelText('Fat g')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Enter a number from 0 to 3000')).toBeVisible();
    expect(screen.getByText('Enter a number from 0 to 300')).toBeVisible();
  });

  it('asks for at least one item when all are removed', async () => {
    const user = userEvent.setup();
    const onSave = setup();
    await user.click(screen.getByRole('button', { name: 'Remove Poha' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Add at least one item');
  });

  it('saves clean items with no totals, rounding kcal and treating empty macros as 0', async () => {
    const user = userEvent.setup();
    const onSave = setup([
      item({ name: 'Dal', portion: '', kcal: 150, proteinG: 9, carbsG: 20, fatG: 4 }),
    ]);
    const group = screen.getByRole('group', { name: 'Item 1: Dal' });
    await user.clear(within(group).getByLabelText('kcal'));
    await user.type(within(group).getByLabelText('kcal'), '240.6');
    await user.clear(within(group).getByLabelText('Fat g'));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledTimes(1);
    const v = onSave.mock.calls[0]![0] as { items: Record<string, unknown>[] };
    expect(v.items).toEqual([
      {
        name: 'Dal',
        portion: '',
        grams: null,
        kcal: 241,
        proteinG: 9,
        carbsG: 20,
        fatG: 0,
        confidence: null,
        fromLabel: false,
      },
    ]);
  });
});
