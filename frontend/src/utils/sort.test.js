// Sort helper tests (Week 9)
import { SORT_OPTIONS, DEFAULT_SORT, getSortParams } from './sort';

test('each option asks the backend for the right column and direction', () => {
  expect(getSortParams('newest')).toEqual({ sortBy: 'ListingContractDate', sortOrder: 'desc' });
  expect(getSortParams('price-asc')).toEqual({ sortBy: 'L_SystemPrice', sortOrder: 'asc' });
  expect(getSortParams('price-desc')).toEqual({ sortBy: 'L_SystemPrice', sortOrder: 'desc' });
  expect(getSortParams('sqft-desc')).toEqual({ sortBy: 'LM_Int2_3', sortOrder: 'desc' });
  expect(getSortParams('beds-desc')).toEqual({ sortBy: 'L_Keyword2', sortOrder: 'desc' });
});

test('an unknown value falls back to Newest', () => {
  expect(getSortParams('oops')).toEqual({ sortBy: 'ListingContractDate', sortOrder: 'desc' });
  expect(getSortParams(undefined)).toEqual({ sortBy: 'ListingContractDate', sortOrder: 'desc' });
});

test('Newest is the default and the first option; option values are unique', () => {
  expect(DEFAULT_SORT).toBe('newest');
  expect(SORT_OPTIONS[0].value).toBe('newest');
  const values = SORT_OPTIONS.map((o) => o.value);
  expect(new Set(values).size).toBe(values.length);
});
