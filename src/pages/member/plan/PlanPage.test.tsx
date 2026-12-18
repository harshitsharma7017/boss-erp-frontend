import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetPreviewStores } from '../../../preview/store';
import { expectNoOutreach, renderPreview } from '../../../preview/testing';
import { DAYS, FOODS, GOALS, MODES, makeSamplePlan, type PlanInput } from './demoData';
import PlanPage from './PlanPage';

afterEach(() => {
  resetPreviewStores();
  vi.unstubAllGlobals();
});

const region = (name: string) => within(screen.getByRole('region', { name }));
const make = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole('button', { name: 'Make my sample plan' }));

describe('Member plan', () => {
  it('shows the notice, the five questions and the disclaimer, and no plan yet', async () => {
    const { fetchMock } = await renderPreview(<PlanPage />, { role: 'member' });
    expect(screen.getByRole('heading', { level: 1, name: 'My plan' })).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent('Preview');
    for (const label of ['Goal', 'Days a week', 'Level', 'Mode', 'Food']) {
      expect(screen.getByRole('combobox', { name: label })).toBeInTheDocument();
    }
    expect(
      screen.getByText('General guidance, not medical advice. Ask your trainer before starting.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Workout week' })).not.toBeInTheDocument();
    expectNoOutreach(fetchMock);
  });

  it('makes the build muscle week for 4 days and the vegetarian day from the template', async () => {
    const user = userEvent.setup();
    const { fetchMock } = await renderPreview(<PlanPage />, { role: 'member' });
    await make(user);
    expect(screen.getByRole('status')).toHaveTextContent('Sample plan, not saved.');
    const week = region('Workout week');
    expect(week.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Monday · Push',
      'Tuesday · Pull',
      'Thursday · Legs',
      'Saturday · Full body and core',
    ]);
    expect(week.getByText('Bench press')).toBeInTheDocument();
    expect(week.getByText('Bench press').closest('li')).toHaveTextContent('3×10');
    expect(week.getAllByText('Start with a 10-minute warm-up.')).toHaveLength(4);
    const food = region('Food for one day');
    expect(food.getByText('Goal: about 2,400 kcal a day')).toBeInTheDocument();
    expect(food.getByText('Poha with peanuts and curd')).toBeInTheDocument();
    expect(food.getAllByRole('listitem')).toHaveLength(5);
    expect(food.getByText('about 380 kcal, 14 g protein')).toBeInTheDocument();
    expectNoOutreach(fetchMock);
  });

  it('follows the answers: days cut the week, food and goal change the day', async () => {
    const user = userEvent.setup();
    await renderPreview(<PlanPage />, { role: 'member' });
    await user.selectOptions(screen.getByRole('combobox', { name: 'Goal' }), 'Lose fat');
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Days a week' }),
      '3 days a week',
    );
    await user.selectOptions(screen.getByRole('combobox', { name: 'Food' }), 'Non-vegetarian');
    await make(user);
    expect(region('Workout week').getAllByRole('heading', { level: 3 })).toHaveLength(3);
    const food = region('Food for one day');
    expect(food.getByText('Goal: about 1,700 kcal a day')).toBeInTheDocument();
    expect(food.getByText('Grilled chicken, rice, stir-fried vegetables')).toBeInTheDocument();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Mode' }), 'Pilates');
    await make(user);
    expect(region('Workout week').getByText('Roll-up')).toBeInTheDocument();
  });

  it('opens the Not sent sheet for Share with trainer and changes nothing', async () => {
    const user = userEvent.setup();
    const { fetchMock } = await renderPreview(<PlanPage />, { role: 'member' });
    await make(user);
    await user.click(screen.getByRole('button', { name: 'Share with trainer' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Not sent' }));
    expect(dialog.getByText(/send this plan to your trainer/)).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Close' }));
    expect(screen.getByRole('region', { name: 'Workout week' })).toBeInTheDocument();
    expectNoOutreach(fetchMock);
  });
});

describe('sample plan templates', () => {
  it('has a workout and a food day for every combination, within the week', () => {
    for (const goal of GOALS)
      for (const mode of MODES)
        for (const days of DAYS)
          for (const food of FOODS) {
            const input: PlanInput = { goal, mode, days, food, level: 'beginner' };
            const plan = makeSamplePlan(input);
            expect(plan.workout).toHaveLength(days);
            expect(plan.workout.every((d) => d.exercises.length >= 3)).toBe(true);
            expect(new Set(plan.workout.map((d) => d.weekday)).size).toBe(days);
            expect(plan.diet.meals).toHaveLength(5);
          }
  });
});
