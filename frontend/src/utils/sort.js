// Sort helpers (Week 9): the "Sort by" options and what each one asks the backend for.
// sortBy must be one of the backend's whitelisted columns (routes/properties.js).

export const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest', sortBy: 'ListingContractDate', sortOrder: 'desc' },
  { value: 'price-asc', label: 'Price: low → high', sortBy: 'L_SystemPrice', sortOrder: 'asc' },
  { value: 'price-desc', label: 'Price: high → low', sortBy: 'L_SystemPrice', sortOrder: 'desc' },
  { value: 'sqft-desc', label: 'Largest sqft', sortBy: 'LM_Int2_3', sortOrder: 'desc' },
  { value: 'beds-desc', label: 'Most beds', sortBy: 'L_Keyword2', sortOrder: 'desc' },
];

export const DEFAULT_SORT = 'newest';

// 'price-asc' → { sortBy: 'L_SystemPrice', sortOrder: 'asc' }; an unknown value → the default (Newest)
export function getSortParams(value) {
  const option = SORT_OPTIONS.find((o) => o.value === value) ?? SORT_OPTIONS[0];
  return { sortBy: option.sortBy, sortOrder: option.sortOrder };
}
