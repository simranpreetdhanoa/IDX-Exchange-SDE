import { SORT_OPTIONS } from '../utils/sort';
import PropTypes from 'prop-types';
import './SortDropdown.css';

// "Sort by" dropdown (Week 9). The listings page owns the chosen value; this just shows it and reports changes.
// value: the chosen option ('newest', 'price-asc'…); onChange: called with the new value
export default function SortDropdown({ value, onChange }) {
  return (
    <label className="sort-dropdown">
      Sort by
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {SORT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

// PropTypes (Week 10): value must be one of the sort options ('newest', 'price-asc'…)
SortDropdown.propTypes = {
  value: PropTypes.oneOf(SORT_OPTIONS.map((option) => option.value)).isRequired,
  onChange: PropTypes.func.isRequired,
};
