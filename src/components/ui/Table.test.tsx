import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Table } from './ui';

describe('Table stack', () => {
  it('labels every cell with its column header, for the phone card layout', () => {
    render(
      <Table label="Plans" stack>
        <thead>
          <tr>
            <th scope="col">Plan</th>
            <th scope="col">Fee</th>
            <th scope="col" />
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Monthly</th>
            <td>₹1,500</td>
            <td>
              <button type="button">Edit</button>
            </td>
          </tr>
        </tbody>
      </Table>,
    );
    expect(screen.getByRole('region', { name: 'Plans' })).toBeInTheDocument();
    expect(screen.getByText('₹1,500')).toHaveAttribute('data-label', 'Fee');
    // An action column has no header, so its cell spans the card with no label.
    expect(screen.getByRole('button', { name: 'Edit' }).closest('td')).toHaveAttribute(
      'data-label',
      '',
    );
  });

  it('adds no labels when the table is not stacked', () => {
    render(
      <Table label="Plans">
        <thead>
          <tr>
            <th scope="col">Fee</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>₹1,500</td>
          </tr>
        </tbody>
      </Table>,
    );
    expect(screen.getByText('₹1,500')).not.toHaveAttribute('data-label');
  });
});
