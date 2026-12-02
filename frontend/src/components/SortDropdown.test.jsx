// SortDropdown tests (Week 9)
import { render, screen, fireEvent } from '@testing-library/react';
import SortDropdown from './SortDropdown';

test('shows "Sort by" with the 5 options in order, and the chosen one selected', () => {
  render(<SortDropdown value="price-desc" onChange={() => {}} />);
  const select = screen.getByLabelText('Sort by');
  expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
    'Newest', 'Price: low → high', 'Price: high → low', 'Largest sqft', 'Most beds',
  ]);
  expect(select).toHaveValue('price-desc');
});

test('choosing an option calls onChange with its value', () => {
  const onChange = jest.fn();
  render(<SortDropdown value="newest" onChange={onChange} />);
  fireEvent.change(screen.getByLabelText('Sort by'), { target: { value: 'beds-desc' } });
  expect(onChange).toHaveBeenCalledWith('beds-desc');
});
